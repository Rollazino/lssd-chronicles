import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

type WebProfile = {
  id: string;
  email: string | null;
  nickname: string | null;
  role: "admin" | "contributor";
  can_manage_media: boolean;
  can_manage_command: boolean;
  can_manage_end_of_watch: boolean;
  can_manage_wanted: boolean;
  can_manage_announcements: boolean;
};

type PermissionField = Exclude<keyof WebProfile, "id" | "email" | "nickname" | "role">;

const permissionLabels: { field: PermissionField; label: string }[] = [
  { field: "can_manage_media", label: "Média" },
  { field: "can_manage_command", label: "Command" },
  { field: "can_manage_end_of_watch", label: "End of Watch" },
  { field: "can_manage_wanted", label: "Hledané osoby" },
  { field: "can_manage_announcements", label: "Oznámení úvodní stránky" },
];

type WebPermissionAdminProps = {
  client: SupabaseClient;
};

const WebPermissionAdmin = ({ client }: WebPermissionAdminProps) => {
  const [profiles, setProfiles] = useState<WebProfile[]>([]);
  const [nicknameDrafts, setNicknameDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProfiles = useCallback(async () => {
    setError("");
    const { data, error: queryError } = await client
      .from("media_profiles")
      .select("id, email, nickname, role, can_manage_media, can_manage_command, can_manage_end_of_watch, can_manage_wanted, can_manage_announcements")
      .order("email", { ascending: true });

    if (queryError) {
      setError(`Účty a jejich oprávnění se nepodařilo načíst: ${queryError.message}`);
      setLoading(false);
      return;
    }

    setProfiles((data ?? []) as WebProfile[]);
    setLoading(false);
  }, [client]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  const updatePermission = async (profile: WebProfile, field: PermissionField, value: boolean) => {
    setSavingId(profile.id);
    setError("");
    setNotice("");
    const { error: updateError } = await client
      .from("media_profiles")
      .update({ [field]: value })
      .eq("id", profile.id)
      .select("id")
      .single();

    if (updateError) {
      setError(`Oprávnění pro ${profile.email ?? "účet"} se nepodařilo změnit: ${updateError.message}`);
      setSavingId("");
      return;
    }

    setProfiles((current) => current.map((item) =>
      item.id === profile.id ? { ...item, [field]: value } : item
    ));
    setNotice(`Oprávnění pro ${profile.email ?? "účet"} bylo aktualizováno.`);
    setSavingId("");
  };

  const updateNickname = async (profile: WebProfile) => {
    const nickname = (nicknameDrafts[profile.id] ?? profile.nickname ?? "").trim() || null;
    setSavingId(profile.id);
    setError("");
    setNotice("");
    const { error: updateError } = await client
      .from("media_profiles")
      .update({ nickname })
      .eq("id", profile.id)
      .select("id")
      .single();

    if (updateError) {
      setError(`Přezdívku pro ${profile.email ?? "účet"} se nepodařilo uložit: ${updateError.message}`);
      setSavingId("");
      return;
    }

    setProfiles((current) => current.map((item) =>
      item.id === profile.id ? { ...item, nickname } : item
    ));
    setNicknameDrafts((current) => {
      const remaining = { ...current };
      delete remaining[profile.id];
      return remaining;
    });
    setNotice(`Přezdívka pro ${profile.email ?? "účet"} byla uložena.`);
    setSavingId("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Oprávnění účtů</CardTitle>
        <CardDescription>
          Účty nejprve pozvěte v Supabase Auth. Poté jim zde přidělte přístup jen k potřebným částem webu.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? (
          <p className="text-sm text-muted-foreground">Načítám účty…</p>
        ) : profiles.length === 0 ? (
          <p className="text-sm text-muted-foreground">Zatím není vytvořený žádný účet.</p>
        ) : profiles.map((profile) => (
          <div key={profile.id} className="rounded-lg border p-4">
            <div className="mb-4 space-y-3">
              <div>
                <p className="font-medium">{profile.nickname || profile.email || "Účet bez e-mailu"}</p>
                {profile.nickname && <p className="text-sm text-muted-foreground">{profile.email ?? "Účet bez e-mailu"}</p>}
                <p className="text-xs text-muted-foreground">{profile.role === "admin" ? "Správce webu – plný přístup" : "Přispěvatel"}</p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor={`nickname-${profile.id}`}>Přezdívka účtu</label>
                <Input
                  id={`nickname-${profile.id}`}
                  value={nicknameDrafts[profile.id] ?? profile.nickname ?? ""}
                  placeholder="Přezdívka (nepovinná)"
                  disabled={savingId === profile.id}
                  onChange={(event) => setNicknameDrafts((current) => ({
                    ...current,
                    [profile.id]: event.target.value,
                  }))}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingId === profile.id
                    || (nicknameDrafts[profile.id] ?? profile.nickname ?? "") === (profile.nickname ?? "")}
                  onClick={() => void updateNickname(profile)}
                >
                  Uložit přezdívku
                </Button>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {permissionLabels.map(({ field, label }) => (
                <label key={field} className="flex items-center justify-between gap-3 rounded-md bg-muted/40 p-3 text-sm">
                  <span>{label}</span>
                  <Switch
                    checked={profile.role === "admin" || profile[field]}
                    disabled={profile.role === "admin" || savingId === profile.id}
                    onCheckedChange={(checked) => void updatePermission(profile, field, checked)}
                    aria-label={`${label} oprávnění pro ${profile.email ?? "účet"}`}
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {notice && <p className="text-sm text-primary" role="status">{notice}</p>}
      </CardContent>
    </Card>
  );
};

export default WebPermissionAdmin;
