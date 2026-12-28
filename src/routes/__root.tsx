import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { AlertTriangle, Download } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

import appCss from "../styles.css?url";
import { AccessibilitySettings } from "../components/squire/AccessibilitySettings";
import { AccessibilityAnnouncerProvider } from "../components/squire/AccessibilityAnnouncer";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AppLanguageProvider } from "../lib/app-language";
import { useStorageWarning } from "../lib/character";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Squire" },
      { name: "description", content: "Squire — an accessible digital character sheet for tabletop RPGs." },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "Squire" },
      { property: "og:description", content: "Squire — an accessible digital character sheet for tabletop RPGs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,600&display=swap" },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}


function StorageStatusBanner() {
  const warning = useStorageWarning();
  if (!warning) return null;

  const downloadRecoveryCopy = () => {
    if (!warning.recoveryData) return;
    const blob = new Blob([warning.recoveryData], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "squire-recovery-data.json";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      role="alert"
      aria-live="assertive"
      className="mx-auto mb-4 flex w-full max-w-3xl flex-col gap-3 border-4 border-destructive bg-background p-4 text-foreground"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" className="mt-1 size-6 shrink-0 text-destructive" />
        <div>
          <h2 className="text-lg font-bold">Character storage warning</h2>
          <p className="mt-1 text-base leading-relaxed">{warning.message}</p>
        </div>
      </div>
      {warning.recoveryData && (
        <button className="squire-btn justify-center self-start" onClick={downloadRecoveryCopy}>
          <Download aria-hidden="true" className="size-4" />
          Download recovery copy
        </button>
      )}
    </section>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void CapacitorUpdater.notifyAppReady().catch((error) => {
      // OTA must never prevent Squire from opening or working offline.
      console.warn("[Squire] OTA updater could not confirm app readiness:", error);
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AppLanguageProvider>
        <AccessibilityAnnouncerProvider>
          <AccessibilitySettings>
            {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
            <main className="min-h-screen pb-44">
              <div className="px-4 pt-3">
                <StorageStatusBanner />
              </div>
              <Outlet />
            </main>
          </AccessibilitySettings>
        </AccessibilityAnnouncerProvider>
      </AppLanguageProvider>
    </QueryClientProvider>
  );
}
