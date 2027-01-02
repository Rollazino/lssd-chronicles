import { useCallback, useEffect, useState, type ChangeEvent, type ReactNode } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import ProfileImageCropper from "@/components/ProfileImageCropper";
import { notifyApproval } from "@/lib/approval-notifications";
import { defaultCommandStaff, defaultEndOfWatchStaff, defaultSupervisorStaff } from "@/lib/default-site-content";
import { PRESS_RELEASE_IMAGE_BUCKET } from "@/lib/supabase";
import { formatExperience } from "@/lib/experience";
import {
  COMMAND_STAFF_RANKS,
  END_OF_WATCH_RANKS,
  getRankOrder,
  getRankOptions,
  normalizeRankName,
  sortByRankDescending,
  SUPERVISOR_STAFF_RANKS,
} from "@/lib/ranks";
import {
  isCommandContent,
  isEndOfWatchContent,
  type CommandContent,
  type CommandOfficer,
  type EndOfWatchContent,
  type EndOfWatchOfficer,
} from "@/lib/site-content";

type SiteContentSection = "command" | "endofwatch";

type ContentSubmission = {
  id: string;
  section: SiteContentSection;
  content: unknown;
  status: "pending" | "approved" | "rejected";
  created_by: string;
  created_at: string;
};

type SubmissionPreview = {
  officer: CommandOfficer | EndOfWatchOfficer;
  group: string;
  action: "Přidáno" | "Upraveno";
};

type SubmissionChanges = {
  cards: SubmissionPreview[];
  removed: { name: string; group: string }[];
};

const getSubmissionChanges = (
  submission: ContentSubmission,
  currentCommand: CommandContent,
  currentEndOfWatch: EndOfWatchContent,
): SubmissionChanges | null => {
  const compareGroup = <T extends CommandOfficer | EndOfWatchOfficer>(
    next: T[],
    current: T[],
    group: string,
  ) => {
    const currentByName = new Map(current.map((officer) => [officer.name, officer]));
    const nextByName = new Map(next.map((officer) => [officer.name, officer]));
    const cards = next.flatMap((officer) => {
      const previous = currentByName.get(officer.name);
      if (previous && JSON.stringify(previous) === JSON.stringify(officer)) return [];
      return [{ officer, group, action: previous ? "Upraveno" as const : "Přidáno" as const }];
    });
    const removed = current
      .filter((officer) => !nextByName.has(officer.name))
      .map((officer) => ({ name: officer.name, group }));
    return { cards, removed };
  };

  if (submission.section === "command" && isCommandContent(submission.content)) {
    const commandChanges = compareGroup(
      submission.content.commandStaff,
      currentCommand.commandStaff,
      "Command Staff",
    );
    const supervisorChanges = compareGroup(
      submission.content.supervisorStaff,
      currentCommand.supervisorStaff,
      "Supervisor Staff",
    );
    return {
      cards: [...commandChanges.cards, ...supervisorChanges.cards],
      removed: [...commandChanges.removed, ...supervisorChanges.removed],
    };
  }
  if (submission.section === "endofwatch" && isEndOfWatchContent(submission.content)) {
    return compareGroup(
      submission.content.officers,
      currentEndOfWatch.officers,
      "End of Watch",
    );
  }
  return null;
};

type SiteContentAdminProps = {
  client: SupabaseClient;
  userId: string;
  section: SiteContentSection;
  canEdit: boolean;
  isAdmin: boolean;
};

const emptyCommandOfficer = (): CommandOfficer => ({
  name: "",
  title: "",
  experience: "",
  image: "",
  description: "",
  achievements: [],
  status: "alive",
});

const emptyEndOfWatchOfficer = (): EndOfWatchOfficer => ({
  ...emptyCommandOfficer(),
  status: "dead",
  dateOfDeath: "",
  memorialQuote: "",
});

const removeMatchingCard = <T extends { name: string },>(cards: T[], target: T) => {
  const exactIndex = cards.findIndex((card) => JSON.stringify(card) === JSON.stringify(target));
  const nameMatches = cards.flatMap((card, index) => card.name === target.name ? [index] : []);
  const index = exactIndex >= 0 ? exactIndex : nameMatches.length === 1 ? nameMatches[0] : -1;
  return index < 0 ? cards : cards.filter((_, cardIndex) => cardIndex !== index);
};

const ContentField = ({ label, children }: { label: string; children: ReactNode }) => {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-medium">{label}</span>
      {children}
    </label>
  );
};

const SiteContentAdmin = ({ client, userId, section, canEdit, isAdmin }: SiteContentAdminProps) => {
  const [commandContent, setCommandContent] = useState<CommandContent>({
    commandStaff: defaultCommandStaff,
    supervisorStaff: defaultSupervisorStaff,
  });
  const [endOfWatchContent, setEndOfWatchContent] = useState<EndOfWatchContent>({
    officers: defaultEndOfWatchStaff,
  });
  const [publishedCommandContent, setPublishedCommandContent] = useState<CommandContent>({
    commandStaff: defaultCommandStaff,
    supervisorStaff: defaultSupervisorStaff,
  });
  const [publishedEndOfWatchContent, setPublishedEndOfWatchContent] = useState<EndOfWatchContent>({
    officers: defaultEndOfWatchStaff,
  });
  const [selectedGroup, setSelectedGroup] = useState<"commandStaff" | "supervisorStaff">("commandStaff");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [submissions, setSubmissions] = useState<ContentSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [contentLoadError, setContentLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [pendingImageUpdate, setPendingImageUpdate] = useState<((url: string) => void) | null>(null);

  const loadSubmissions = useCallback(async () => {
    const { data, error: queryError } = await client
      .from("site_content_submissions")
      .select("id, section, content, status, created_by, created_at")
      .order("created_at", { ascending: false });

    if (queryError) {
      setError(`Návrhy ke schválení se nepodařilo načíst: ${queryError.message}`);
      return;
    }

    setSubmissions((data ?? []) as ContentSubmission[]);
  }, [client]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setContentLoadError(false);
    setError("");

    client
      .from("site_content")
      .select("content")
      .eq("section", section)
      .maybeSingle()
      .then(({ data, error: queryError }) => {
        if (!active) return;
        if (queryError) {
          setError(`Aktuální obsah se nepodařilo načíst: ${queryError.message}`);
          setContentLoadError(true);
        } else if (data) {
          if (section === "command" && isCommandContent(data.content)) {
            const normalizedContent = {
              commandStaff: sortByRankDescending(data.content.commandStaff),
              supervisorStaff: sortByRankDescending(data.content.supervisorStaff),
            };
            setCommandContent(normalizedContent);
            setPublishedCommandContent(normalizedContent);
          } else if (section === "endofwatch" && isEndOfWatchContent(data.content)) {
            const normalizedContent = {
              officers: data.content.officers.map((officer) => ({
                ...officer,
                title: normalizeRankName(officer.title),
              })),
            };
            setEndOfWatchContent(normalizedContent);
            setPublishedEndOfWatchContent(normalizedContent);
          } else {
            setError("Uložený obsah má neplatný formát. Návrh nelze bezpečně upravit.");
            setContentLoadError(true);
          }
        } else if (section === "command") {
          setCommandContent({ commandStaff: defaultCommandStaff, supervisorStaff: defaultSupervisorStaff });
          setPublishedCommandContent({ commandStaff: defaultCommandStaff, supervisorStaff: defaultSupervisorStaff });
        } else {
          setEndOfWatchContent({ officers: defaultEndOfWatchStaff });
          setPublishedEndOfWatchContent({ officers: defaultEndOfWatchStaff });
        }
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [client, section]);

  useEffect(() => {
    setSelectedIndex(0);
    setSelectedGroup("commandStaff");
  }, [section]);

  useEffect(() => {
    void loadSubmissions();
  }, [loadSubmissions]);

  const commandCards = commandContent[selectedGroup];
  const sortedCommandCards = commandCards
    .map((officer, index) => ({ officer, index }))
    .sort((a, b) => getRankOrder(b.officer.title) - getRankOrder(a.officer.title) || a.index - b.index);
  const selectedCommandOfficer = commandCards[selectedIndex];
  const selectedEndOfWatchOfficer = endOfWatchContent.officers[selectedIndex];
  const commandRankChoices = selectedCommandOfficer
    ? getRankOptions(
      selectedGroup === "commandStaff" ? COMMAND_STAFF_RANKS : SUPERVISOR_STAFF_RANKS,
      selectedCommandOfficer.title,
    )
    : [];
  const endOfWatchRankChoices = selectedEndOfWatchOfficer
    ? getRankOptions(END_OF_WATCH_RANKS, selectedEndOfWatchOfficer.title)
    : [];

  const addCommandOfficer = () => {
    setCommandContent((current) => ({
      ...current,
      [selectedGroup]: [...current[selectedGroup], emptyCommandOfficer()],
    }));
    setSelectedIndex(commandCards.length);
  };

  const removeSelectedCommandOfficer = () => {
    if (!selectedCommandOfficer || !window.confirm(`Odebrat profil ${selectedCommandOfficer.name || "bez jména"} z návrhu?`)) {
      return;
    }
    const next = commandCards.filter((_, index) => index !== selectedIndex);
    setCommandContent((current) => ({ ...current, [selectedGroup]: next }));
    setSelectedIndex(Math.max(0, selectedIndex - 1));
  };

  const updateCommandOfficer = (changes: Partial<CommandOfficer>) => {
    setCommandContent((current) => ({
      ...current,
      [selectedGroup]: current[selectedGroup].map((officer, index) =>
        index === selectedIndex ? { ...officer, ...changes } : officer
      ),
    }));
  };

  const addEndOfWatchOfficer = () => {
    setEndOfWatchContent((current) => ({
      officers: [...current.officers, emptyEndOfWatchOfficer()],
    }));
    setSelectedIndex(endOfWatchContent.officers.length);
  };

  const removeSelectedEndOfWatchOfficer = () => {
    if (!selectedEndOfWatchOfficer || !window.confirm(`Odebrat vzpomínku na ${selectedEndOfWatchOfficer.name || "bez jména"} z návrhu?`)) {
      return;
    }
    setEndOfWatchContent((current) => ({
      officers: current.officers.filter((_, index) => index !== selectedIndex),
    }));
    setSelectedIndex(Math.max(0, selectedIndex - 1));
  };

  const removePublishedCard = async (
    group: "commandStaff" | "supervisorStaff" | "officers",
    officer: CommandOfficer | EndOfWatchOfficer,
  ) => {
    const description = "memorialQuote" in officer ? "vzpomínku" : "profil";
    if (!window.confirm(`Opravdu chcete odstranit zveřejněný ${description} „${officer.name}“ z aktivní stránky? Tato akce je nevratná.`)) {
      return;
    }

    const fallbackContent = section === "command" ? publishedCommandContent : publishedEndOfWatchContent;
    setSaving(true);
    setError("");
    setNotice("");
    const { error: deleteError } = await client.rpc("remove_site_content_card", {
      target_section: section,
      card_group: group,
      target_card: officer,
      fallback_content: fallbackContent,
    });
    if (deleteError) {
      setError(`Zveřejněnou kartu se nepodařilo odstranit: ${deleteError.message}`);
      setSaving(false);
      return;
    }

    if (section === "command" && group !== "officers" && !("memorialQuote" in officer)) {
      setPublishedCommandContent((current) => ({
        ...current,
        [group]: removeMatchingCard(current[group], officer),
      }));
      setCommandContent((current) => ({
        ...current,
        [group]: removeMatchingCard(current[group], officer),
      }));
    } else if (section === "endofwatch" && group === "officers" && "memorialQuote" in officer) {
      setPublishedEndOfWatchContent((current) => ({
        officers: removeMatchingCard(current.officers, officer),
      }));
      setEndOfWatchContent((current) => ({
        officers: removeMatchingCard(current.officers, officer),
      }));
    }

    setNotice("Zveřejněná karta byla odstraněna z aktivní stránky.");
    await loadSubmissions();
    setSaving(false);
  };

  const updateEndOfWatchOfficer = (changes: Partial<EndOfWatchOfficer>) => {
    setEndOfWatchContent((current) => ({
      officers: current.officers.map((officer, index) =>
        index === selectedIndex ? { ...officer, ...changes } : officer
      ),
    }));
  };

  const handleImageSelection = (event: ChangeEvent<HTMLInputElement>, updateImage: (url: string) => void) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("Obrázek musí být JPG, PNG, WebP nebo GIF.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Obrázek může mít nejvýše 10 MB.");
      return;
    }

    setError("");
    setPendingImageUpdate(() => updateImage);
    setPendingImage(file);
  };

  const uploadImage = async (file: File, updateImage: (url: string) => void) => {
    setSaving(true);
    setError("");
    const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
    const path = `${userId}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await client.storage
      .from(PRESS_RELEASE_IMAGE_BUCKET)
      .upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false });
    if (uploadError) {
      setError(`Obrázek se nepodařilo nahrát: ${uploadError.message}`);
      setSaving(false);
      return;
    }
    updateImage(client.storage.from(PRESS_RELEASE_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl);
    setError("");
    setSaving(false);
  };

  const submitForApproval = async () => {
    if (!canEdit || loading || contentLoadError) return;
    const content = section === "command" ? commandContent : endOfWatchContent;
    if (section === "command" && (!isCommandContent(content) || !content.commandStaff.length || !content.supervisorStaff.length)) {
      setError("V obou částech Commandu musí zůstat alespoň jeden platný profil.");
      return;
    }
    if (section === "endofwatch" && (!isEndOfWatchContent(content) || !content.officers.length)) {
      setError("End of Watch musí obsahovat alespoň jeden platný profil.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");
    const { data: submission, error: insertError } = await client
      .from("site_content_submissions")
      .insert({ section, content, created_by: userId })
      .select("id")
      .single();
    if (insertError) {
      setError(`Návrh se nepodařilo odeslat ke schválení: ${insertError.message}`);
      setSaving(false);
      return;
    }

    setNotice("Návrh byl odeslán správci. Veřejná stránka se změní až po schválení.");
    await loadSubmissions();
    const notificationError = await notifyApproval(client, section, submission.id);
    if (notificationError) {
      setError((current) => [
        current,
        `Návrh byl odeslán, ale upozornění na Discord se nepodařilo odeslat: ${notificationError}`,
      ].filter(Boolean).join(" "));
    }
    setSaving(false);
  };

  const reviewSubmission = async (submission: ContentSubmission, decision: "approved" | "rejected") => {
    setError("");
    const valid = submission.section === "command"
      ? isCommandContent(submission.content)
      : isEndOfWatchContent(submission.content);
    if (decision === "approved" && !valid) {
      setError("Tento návrh má neplatný formát a nelze jej schválit.");
      return;
    }
    const { error: reviewError } = await client.rpc("review_site_content_submission", {
      submission_id: submission.id,
      decision,
    });
    if (reviewError) {
      setError(`Návrh se nepodařilo ${decision === "approved" ? "schválit" : "zamítnout"}: ${reviewError.message}`);
      return;
    }
    setNotice(decision === "approved" ? "Návrh byl schválen a zveřejněn." : "Návrh byl zamítnut.");
    await loadSubmissions();
  };

  const editRejectedSubmission = (submission: ContentSubmission) => {
    if (submission.section !== section || !canEdit) return;

    if (submission.section === "command" && isCommandContent(submission.content)) {
      setCommandContent({
        commandStaff: sortByRankDescending(submission.content.commandStaff),
        supervisorStaff: sortByRankDescending(submission.content.supervisorStaff),
      });
      setSelectedGroup("commandStaff");
      setSelectedIndex(0);
    } else if (submission.section === "endofwatch" && isEndOfWatchContent(submission.content)) {
      setEndOfWatchContent({
        officers: submission.content.officers.map((officer) => ({
          ...officer,
          title: normalizeRankName(officer.title),
        })),
      });
      setSelectedIndex(0);
    } else {
      setError("Vrácený návrh má neplatný formát a nelze jej upravit.");
      return;
    }

    setError("");
    setNotice("Vrácený návrh je načtený. Po úpravě ho můžete znovu odeslat ke schválení.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const selectedLabel = (officer: CommandOfficer | EndOfWatchOfficer | undefined, index: number) =>
    officer?.name.trim() || `Nový profil ${index + 1}`;

  return (
    <div className="space-y-8">
      <ProfileImageCropper
        file={pendingImage}
        onCancel={() => {
          setPendingImage(null);
          setPendingImageUpdate(null);
        }}
        onApply={async (croppedFile) => {
          if (!pendingImageUpdate) {
            setError("Pro ořezanou fotografii se nepodařilo určit profil.");
            return;
          }
          await uploadImage(croppedFile, pendingImageUpdate);
        }}
      />
      {canEdit && (
        <Card>
          <CardHeader>
            <CardTitle>{section === "command" ? "Profily Command Staff" : "Profily End of Watch"}</CardTitle>
            <CardDescription>
              Úpravy se odešlou ke schválení. Veřejný obsah se změní až poté, co je schválí správce.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {loading ? (
              <p className="text-sm text-muted-foreground">Načítám aktuální obsah…</p>
            ) : (
              <>
                {section === "command" ? (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant={selectedGroup === "commandStaff" ? "default" : "outline"} onClick={() => { setSelectedGroup("commandStaff"); setSelectedIndex(0); }}>
                        Command Staff
                      </Button>
                      <Button type="button" variant={selectedGroup === "supervisorStaff" ? "default" : "outline"} onClick={() => { setSelectedGroup("supervisorStaff"); setSelectedIndex(0); }}>
                        Supervisor Staff
                      </Button>
                      <Button type="button" variant="outline" onClick={addCommandOfficer}>Přidat kartu</Button>
                    </div>
                    {isAdmin && (
                      <div className="space-y-2 rounded-lg border p-4">
                        <p className="text-sm font-medium">Zveřejněné karty – {selectedGroup === "commandStaff" ? "Command Staff" : "Supervisor Staff"}</p>
                        <div className="flex flex-wrap gap-2">
                          {publishedCommandContent[selectedGroup].map((officer, index) => (
                            <Button
                              key={`${officer.name}-${index}`}
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={saving || publishedCommandContent[selectedGroup].length <= 1}
                              onClick={() => void removePublishedCard(selectedGroup, officer)}
                            >
                              Odebrat {officer.name || "kartu"} z aktivní stránky
                            </Button>
                          ))}
                        </div>
                        {publishedCommandContent[selectedGroup].length <= 1 && (
                          <p className="text-xs text-muted-foreground">V každé části musí zůstat alespoň jedna karta.</p>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {sortedCommandCards.map(({ officer, index }) => (
                        <Button key={`${officer.name}-${index}`} type="button" size="sm" variant={selectedIndex === index ? "secondary" : "outline"} onClick={() => setSelectedIndex(index)}>
                          {selectedLabel(officer, index)}
                        </Button>
                      ))}
                    </div>
                    {selectedCommandOfficer && (
                      <div className="grid gap-5 md:grid-cols-2">
                        <ContentField label="Jméno">
                          <Input value={selectedCommandOfficer.name} onChange={(event) => updateCommandOfficer({ name: event.target.value })} maxLength={100} />
                        </ContentField>
                        <ContentField label="Hodnost">
                          <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={selectedCommandOfficer.title}
                            onChange={(event) => updateCommandOfficer({ title: event.target.value })}
                          >
                            <option value="" disabled>Vyberte hodnost</option>
                            {commandRankChoices.map((rank) => (
                              <option key={rank} value={rank}>
                                {rank}{!(selectedGroup === "commandStaff" ? COMMAND_STAFF_RANKS : SUPERVISOR_STAFF_RANKS).includes(rank) ? " (stávající hodnost)" : ""}
                              </option>
                            ))}
                          </select>
                        </ContentField>
                        <ContentField label="Praxe">
                          <Input value={selectedCommandOfficer.experience} onChange={(event) => updateCommandOfficer({ experience: event.target.value })} placeholder="např. 4 nebo 4 roky služby" maxLength={120} />
                          <p className="text-xs text-muted-foreground">U samotného čísla se tvar rok/roky/let doplní automaticky.</p>
                        </ContentField>
                        <ContentField label="Fotografie">
                          <Input value={selectedCommandOfficer.image} onChange={(event) => updateCommandOfficer({ image: event.target.value })} placeholder="/images/..." />
                          <Input aria-label="Nahrát fotografii profilu" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={saving || Boolean(pendingImage)} onChange={(event) => handleImageSelection(event, (image) => updateCommandOfficer({ image }))} />
                        </ContentField>
                        <ContentField label="Popis">
                          <Textarea value={selectedCommandOfficer.description} onChange={(event) => updateCommandOfficer({ description: event.target.value })} rows={6} maxLength={6000} />
                        </ContentField>
                        <ContentField label="Úspěchy (každý na samostatný řádek)">
                          <Textarea value={selectedCommandOfficer.achievements.join("\n")} onChange={(event) => updateCommandOfficer({ achievements: event.target.value.split("\n").filter((item) => item.trim()) })} rows={6} />
                        </ContentField>
                        <ContentField label="Stav profilu">
                          <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={selectedCommandOfficer.status}
                            onChange={(event) => {
                              const status = event.target.value as CommandOfficer["status"];
                              updateCommandOfficer({
                                status,
                                ...(status === "alive" ? { endOfWatch: undefined } : {}),
                              });
                            }}
                          >
                            <option value="alive">Aktivní</option>
                            <option value="dead">Zesnulý / RIP</option>
                          </select>
                        </ContentField>
                        {selectedCommandOfficer.status === "dead" && (
                          <div className="space-y-3">
                            <label className="flex items-center gap-2 text-sm font-medium">
                              <input
                                type="checkbox"
                                checked={Boolean(selectedCommandOfficer.endOfWatch)}
                                onChange={(event) => updateCommandOfficer({
                                  endOfWatch: event.target.checked
                                    ? { memorialQuote: selectedCommandOfficer.endOfWatch?.memorialQuote ?? "" }
                                    : undefined,
                                })}
                              />
                              Přesunout na stránku End of Watch
                            </label>
                            {selectedCommandOfficer.endOfWatch && (
                              <ContentField label="Vzpomínkový popisek">
                                <Textarea
                                  value={selectedCommandOfficer.endOfWatch.memorialQuote}
                                  onChange={(event) => updateCommandOfficer({
                                    endOfWatch: { memorialQuote: event.target.value },
                                  })}
                                  rows={4}
                                  maxLength={1200}
                                />
                              </ContentField>
                            )}
                          </div>
                        )}
                        <div className="flex items-end">
                          <Button type="button" variant="destructive" onClick={removeSelectedCommandOfficer}>Odebrat kartu z návrhu</Button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" variant="outline" onClick={addEndOfWatchOfficer}>Přidat vzpomínku</Button>
                    </div>
                    {isAdmin && (
                      <div className="space-y-2 rounded-lg border p-4">
                        <p className="text-sm font-medium">Zveřejněné vzpomínky</p>
                        <div className="flex flex-wrap gap-2">
                          {publishedEndOfWatchContent.officers.map((officer, index) => (
                            <Button
                              key={`${officer.name}-${index}`}
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={saving || publishedEndOfWatchContent.officers.length <= 1}
                              onClick={() => void removePublishedCard("officers", officer)}
                            >
                              Odebrat {officer.name || "vzpomínku"} z aktivní stránky
                            </Button>
                          ))}
                        </div>
                        {publishedEndOfWatchContent.officers.length <= 1 && (
                          <p className="text-xs text-muted-foreground">Musí zůstat alespoň jedna zveřejněná vzpomínka.</p>
                        )}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {endOfWatchContent.officers.map((officer, index) => (
                        <Button key={`${officer.name}-${index}`} type="button" size="sm" variant={selectedIndex === index ? "secondary" : "outline"} onClick={() => setSelectedIndex(index)}>
                          {selectedLabel(officer, index)}
                        </Button>
                      ))}
                    </div>
                    {selectedEndOfWatchOfficer && (
                      <div className="grid gap-5 md:grid-cols-2">
                        <ContentField label="Jméno">
                          <Input value={selectedEndOfWatchOfficer.name} onChange={(event) => updateEndOfWatchOfficer({ name: event.target.value })} maxLength={100} />
                        </ContentField>
                        <ContentField label="Hodnost">
                          <select
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            value={selectedEndOfWatchOfficer.title}
                            onChange={(event) => updateEndOfWatchOfficer({ title: event.target.value })}
                          >
                            <option value="" disabled>Vyberte hodnost</option>
                            {endOfWatchRankChoices.map((rank) => (
                              <option key={rank} value={rank}>
                                {rank}{!END_OF_WATCH_RANKS.includes(rank) ? " (stávající hodnost)" : ""}
                              </option>
                            ))}
                          </select>
                        </ContentField>
                        <ContentField label="Datum End of Watch">
                          <Input type="date" value={selectedEndOfWatchOfficer.dateOfDeath} onChange={(event) => updateEndOfWatchOfficer({ dateOfDeath: event.target.value })} />
                        </ContentField>
                        <ContentField label="Praxe">
                          <Input value={selectedEndOfWatchOfficer.experience} onChange={(event) => updateEndOfWatchOfficer({ experience: event.target.value })} placeholder="např. 4 nebo 4 roky služby" maxLength={120} />
                          <p className="text-xs text-muted-foreground">U samotného čísla se tvar rok/roky/let doplní automaticky.</p>
                        </ContentField>
                        <ContentField label="Fotografie">
                          <Input value={selectedEndOfWatchOfficer.image} onChange={(event) => updateEndOfWatchOfficer({ image: event.target.value })} placeholder="/images/..." />
                          <Input aria-label="Nahrát fotografii profilu" type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={saving || Boolean(pendingImage)} onChange={(event) => handleImageSelection(event, (image) => updateEndOfWatchOfficer({ image }))} />
                        </ContentField>
                        <ContentField label="Popis">
                          <Textarea value={selectedEndOfWatchOfficer.description} onChange={(event) => updateEndOfWatchOfficer({ description: event.target.value })} rows={6} maxLength={6000} />
                        </ContentField>
                        <ContentField label="Úspěchy (každý na samostatný řádek)">
                          <Textarea value={selectedEndOfWatchOfficer.achievements.join("\n")} onChange={(event) => updateEndOfWatchOfficer({ achievements: event.target.value.split("\n").filter((item) => item.trim()) })} rows={5} />
                        </ContentField>
                        <ContentField label="Vzpomínkový citát">
                          <Textarea value={selectedEndOfWatchOfficer.memorialQuote} onChange={(event) => updateEndOfWatchOfficer({ memorialQuote: event.target.value })} rows={4} maxLength={1200} />
                        </ContentField>
                        <div className="flex items-end">
                          <Button type="button" variant="destructive" onClick={removeSelectedEndOfWatchOfficer}>Odebrat vzpomínku z návrhu</Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
                <Button type="button" disabled={saving || !canEdit || contentLoadError} onClick={() => void submitForApproval()}>
                  {saving ? "Odesílám…" : "Odeslat ke schválení"}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle>Návrhy čekající na schválení</CardTitle>
            <CardDescription>Schválením se nový obsah ihned zveřejní na příslušné stránce.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading ? (
              <p className="text-sm text-muted-foreground">Načítám obsah pro porovnání…</p>
            ) : submissions.filter((submission) => submission.status === "pending" && submission.section === section).length === 0 ? (
              <p className="text-sm text-muted-foreground">Žádné návrhy ke schválení.</p>
            ) : submissions.filter((submission) => submission.status === "pending" && submission.section === section).map((submission) => {
              const changes = getSubmissionChanges(submission, publishedCommandContent, publishedEndOfWatchContent);
              const names = changes
                ? [...changes.cards.map(({ officer }) => officer.name), ...changes.removed.map(({ name }) => name)].join(", ") || "Beze změn oproti zveřejněnému obsahu"
                : "Neplatný obsah";
              return (
                <div key={submission.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
                  <div className="min-w-0">
                    <Badge variant="outline">{submission.section === "command" ? "Command" : "End of Watch"}</Badge>
                    <p className="mt-2 font-medium">{names}</p>
                    <p className="text-xs text-muted-foreground">{new Date(submission.created_at).toLocaleString()}</p>
                    {changes && (changes.cards.length > 0 || changes.removed.length > 0) && (
                      <details className="mt-3 text-sm">
                        <summary className="cursor-pointer font-medium">Náhled změn ({changes.cards.length} karet)</summary>
                        <div className="mt-3 grid gap-4 lg:grid-cols-2">
                          {changes.cards.map(({ officer, group, action }) => (
                            <article key={`${group}-${officer.name}`} className={`overflow-hidden rounded-lg border p-4 ${"memorialQuote" in officer ? "bg-gradient-to-br from-gray-900 via-black to-gray-800 text-white" : "bg-card"}`}>
                              <div className="flex items-center gap-4">
                                <img src={officer.image} alt={officer.name} className="h-20 w-20 shrink-0 rounded-full border-2 border-primary object-cover" />
                                <div className="min-w-0">
                                  <Badge variant={action === "Přidáno" ? "default" : "secondary"}>{action}</Badge>
                                  <p className="mt-2 font-semibold">{officer.name}</p>
                                  <p className="text-sm text-muted-foreground">{officer.title} · {group}</p>
                                  {"dateOfDeath" in officer && <p className="text-xs text-muted-foreground">End of Watch: {officer.dateOfDeath}</p>}
                                </div>
                              </div>
                              <p className="mt-3 whitespace-pre-wrap text-sm">{officer.description}</p>
                              {officer.experience && <p className="mt-2 text-sm text-muted-foreground">Praxe: {formatExperience(officer.experience)}</p>}
                              {officer.achievements.length > 0 && (
                                <ul className="mt-2 list-inside list-disc text-sm">
                                  {officer.achievements.map((achievement, achievementIndex) => (
                                    <li key={achievementIndex}>{achievement}</li>
                                  ))}
                                </ul>
                              )}
                              {"memorialQuote" in officer && officer.memorialQuote && <p className="mt-3 italic">{officer.memorialQuote}</p>}
                            </article>
                          ))}
                          {changes.removed.map(({ name, group }) => (
                            <div key={`${group}-${name}`} className="rounded-lg border border-destructive/40 p-4 text-sm">
                              Odebrána karta <strong>{name}</strong> z části {group}.
                            </div>
                          ))}
                        </div>
                      </details>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={!changes} onClick={() => void reviewSubmission(submission, "approved")}>Schválit</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => void reviewSubmission(submission, "rejected")}>Vrátit k úpravě</Button>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {submissions.some((submission) => submission.created_by === userId) && (
        <Card>
          <CardHeader>
            <CardTitle>Moje návrhy</CardTitle>
            <CardDescription>Stav odeslaných změn Commandu a End of Watch.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {submissions.filter((submission) => submission.created_by === userId).map((submission) => (
              <div key={submission.id} className="flex flex-wrap items-center justify-between gap-3 rounded border p-3">
                <div>
                  <p className="font-medium">{submission.section === "command" ? "Command" : "End of Watch"}</p>
                  <p className="text-xs text-muted-foreground">{new Date(submission.created_at).toLocaleString()}</p>
                </div>
                <Badge variant={submission.status === "approved" ? "default" : submission.status === "rejected" ? "destructive" : "secondary"}>
                  {submission.status === "approved" ? "Schváleno" : submission.status === "rejected" ? "Vráceno k úpravě" : "Čeká na schválení"}
                </Badge>
                {submission.status === "rejected" && submission.section === section && canEdit && (
                  <Button type="button" size="sm" variant="outline" onClick={() => editRejectedSubmission(submission)}>
                    Upravit a znovu odeslat
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
    </div>
  );
};

export default SiteContentAdmin;
