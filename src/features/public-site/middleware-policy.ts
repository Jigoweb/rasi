import {
  AREA_UTILIZZATORI_OPERE,
  canAccessAreaUtilizzatori,
  denyAreaPath,
  isAreaUtilizzatoriPath,
  landingPathForRole,
} from "@/features/area-utilizzatori/access";

export type MiddlewareUser = {
  ruolo?: string | null;
  /** Da app_metadata.artista_id. Assente → null, nessun dato artista. */
  artistaId?: string | null;
} | null;

export function resolveMiddlewareRedirect(
  pathname: string,
  user: MiddlewareUser
): string | null {
  if (pathname === "/") {
    return null;
  }

  if (pathname.startsWith("/auth")) {
    if (
      pathname.startsWith("/auth/imposta-password") ||
      pathname.startsWith("/auth/callback")
    ) {
      return null;
    }
    if (user) return landingPathForRole(user.ruolo);
    return null;
  }

  if (isAreaUtilizzatoriPath(pathname)) {
    if (!user) return "/auth";
    if (pathname === "/utilizzatori" && canAccessAreaUtilizzatori(user.ruolo)) {
      return AREA_UTILIZZATORI_OPERE;
    }
    if (canAccessAreaUtilizzatori(user.ruolo)) return null;
    return denyAreaPath(user.ruolo);
  }

  if (pathname.startsWith("/dashboard")) {
    if (!user) return "/auth";

    const role = user.ruolo;
    if (role === "utilizzatore") return "/utilizzatori";
    if (role === "artista" && !pathname.startsWith("/dashboard/profilo")) {
      return "/dashboard/profilo";
    }
    // Il tirocinante lavora solo nella sezione Opere.
    if (
      role === "tirocinante" &&
      pathname !== "/dashboard/opere" &&
      !pathname.startsWith("/dashboard/opere/")
    ) {
      return "/dashboard/opere";
    }
    if (
      pathname.startsWith("/dashboard/utenti") &&
      role !== "admin" &&
      role !== "operatore"
    ) {
      return "/dashboard";
    }
    // Revisione delle modifiche di base e tirocinante: solo admin e Operatore pro.
    if (
      pathname.startsWith("/dashboard/approvazioni") &&
      role !== "admin" &&
      role !== "operatore"
    ) {
      return "/dashboard";
    }
    // Banca dati musicale (import e revisione dei lotti): solo admin e Operatore pro.
    if (
      pathname.startsWith("/dashboard/musica") &&
      role !== "admin" &&
      role !== "operatore"
    ) {
      return "/dashboard";
    }
    if (pathname.startsWith("/dashboard/cms") && role !== "admin") {
      return "/dashboard";
    }
  }

  return null;
}
