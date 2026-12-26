import { useEffect, useState } from "react";
import { NavLink, type NavLinkProps } from "react-router-dom";
import type { Session } from "@supabase/supabase-js";

function ScrollToTopNavLink({ onClick, ...props }: NavLinkProps) {
  return (
    <NavLink
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) window.scrollTo({ top: 0, behavior: "auto" });
      }}
    />
  );
}
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AlertTriangle, Languages, Menu, Moon, Settings2, Sun } from "lucide-react";
import lssdBadge from "@/assets/lssd-logo.png";
import { isSeptemberRemembrancePeriod } from "@/lib/remembrance";
import { isMovemberPeriod } from "@/lib/movember";
import { useTheme } from "next-themes";
import { useLocalization } from "@/lib/localization-context";
import GoogleTranslateWidget from "@/components/GoogleTranslateWidget";
import { getSupabaseClient } from "@/lib/supabase";

const PreferencesControls = ({ id }: { id: string }) => {
  const { t } = useLocalization();
  const { theme, setTheme } = useTheme();
  const nextTheme = theme === "dark" ? "light" : "dark";

  return (
    <div className="flex items-center gap-2">
      <Languages className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <GoogleTranslateWidget id={id} />
      <Button
        variant="outline"
        size="icon"
        onClick={() => setTheme(nextTheme)}
        aria-label={theme === "dark" ? t("lightMode") : t("darkMode")}
        title={`${t("theme")}: ${theme === "dark" ? t("lightMode") : t("darkMode")}`}
      >
        {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </Button>
    </div>
  );
};

const Navigation = ({ className }: { className?: string }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasAdminAccess, setHasAdminAccess] = useState(false);
  const showRemembranceLink = isSeptemberRemembrancePeriod();
  const showMovemberLink = isMovemberPeriod();
  const { t } = useLocalization();

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    let active = true;
    let requestId = 0;
    const checkAccess = async (session: Session | null) => {
      const currentRequestId = ++requestId;
      if (!session) {
        setHasAdminAccess(false);
        return;
      }

      const { data, error } = await client
        .from("media_profiles")
        .select("role, can_manage_media, can_manage_command, can_manage_end_of_watch, can_manage_wanted, can_manage_announcements")
        .eq("id", session.user.id)
        .maybeSingle();
      if (!active || currentRequestId !== requestId) return;
      if (error) {
        console.error("Unable to check web administration access:", error.message);
        setHasAdminAccess(false);
        return;
      }
      setHasAdminAccess(Boolean(data && (
        data.role === "admin"
        || data.can_manage_media
        || data.can_manage_command
        || data.can_manage_end_of_watch
        || data.can_manage_wanted
        || data.can_manage_announcements
      )));
    };

    client.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Unable to read the current session:", error.message);
      if (active) void checkAccess(data.session);
    });
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) void checkAccess(session);
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const navItems = [
    { to: "/", label: t("home") },
    { to: "/about", label: t("about") },
    { to: "/command", label: t("command") },
    { to: "/divisions", label: t("divisions") },
    { to: "/media", label: t("media") },
    { to: "/hledane-osoby", label: "Hledané osoby" },
    { to: "/recruitment", label: t("careers") },
    //{ to: "/community", label: "Komunita" },
    { to: "/contact", label: t("contact") },
    { to: "/endofwatch", label: t("endOfWatch") },
    ...(showRemembranceLink ? [{ to: "/11-zari", label: "9/11" }] : []),
    ...(showMovemberLink ? [{ to: "/movember", label: "Movember" }] : []),
  ];

  const NavContent = () => (
    <>
      {navItems.map((item) => (
        <ScrollToTopNavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `shrink-0 whitespace-nowrap rounded-md px-2.5 py-2 transition-colors font-medium ${
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-accent hover:text-accent-foreground"
            }`
          }
          onClick={() => setIsOpen(false)}
        >
          {item.label}
        </ScrollToTopNavLink>
      ))}
    </>
  );

  return (
    <nav
      className={`sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 professional-shadow ${className}`}
    >
      <div className="container mx-auto px-4">
        <div className="flex min-h-16 items-center justify-between gap-2 py-2">
          {/* Logo and Title */}
          <ScrollToTopNavLink to="/" className="flex items-center space-x-3">
            <img src={lssdBadge} alt="LSSD Badge" className="h-10 w-10 badge-glow" />
            <div className="flex flex-col">
              <span className="text-lg font-bold text-primary">LSSD</span>
              <span className="text-xs text-muted-foreground hidden sm:block">
                Los Santos Sheriff's Department
              </span>
            </div>
          </ScrollToTopNavLink>

          {/* Desktop Navigation */}
          <div className="hidden 2xl:flex shrink-0 items-center gap-1">
            <NavContent />
          </div>

          {/* Emergency Contact */}
          <div className="hidden 2xl:flex shrink-0 items-center space-x-4">
            <div className="flex items-center space-x-2 text-sm">
              <AlertTriangle className="h-4 w-4 text-destructive" />
              <span className="font-semibold text-destructive">{t("emergency")}</span>
            </div>
          </div>

          <div className="shrink-0">
            {hasAdminAccess && (
              <Button asChild variant="outline" size="icon" aria-label="Správa webu" title="Správa webu">
                <ScrollToTopNavLink to="/admin">
                  <Settings2 className="h-4 w-4" />
                </ScrollToTopNavLink>
              </Button>
            )}
          </div>

          <div className="shrink-0">
            <PreferencesControls id="desktop-site-language" />
          </div>

          {/* Mobile Menu */}
          <div className="shrink-0">
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild className="2xl:hidden">
              <Button variant="outline" size="icon">
                <Menu className="h-5 w-5" />
                <span className="sr-only">{t("openNavigation")}</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] sm:w-[400px]">
              <div className="flex flex-col space-y-4 mt-8">
                <div className="flex items-center space-x-3 mb-6">
                  <img src={lssdBadge} alt="LSSD Badge" className="h-12 w-12" />
                  <div>
                    <SheetTitle className="text-lg font-bold text-primary">LSSD</SheetTitle>
                    <p className="text-sm text-muted-foreground">
                      Los Santos Sheriff's Department
                    </p>
                  </div>
                </div>

                <div className="flex flex-col space-y-2">
                  <NavContent />
                  {hasAdminAccess && (
                    <ScrollToTopNavLink
                      to="/admin"
                      className="flex items-center gap-2 rounded-md px-2.5 py-2 font-medium text-foreground hover:bg-accent hover:text-accent-foreground"
                      onClick={() => setIsOpen(false)}
                    >
                      <Settings2 className="h-4 w-4" /> Správa webu
                    </ScrollToTopNavLink>
                  )}
                </div>

                {/* Mobile Emergency Contacts */}
                <div className="border-t pt-4 mt-6 space-y-3">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <span className="font-semibold text-destructive">{t("emergency")}</span>
                  </div>
                </div>
              </div>
            </SheetContent>
          </Sheet>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default Navigation;