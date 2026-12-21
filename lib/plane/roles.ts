export type PlaneRole = "admin" | "editor" | "reader";

export function toPlaneRole(role: string | null | undefined): PlaneRole {
	if (role === "owner" || role === "admin") return "admin";
	if (role === "integrator") return "editor";
	return "reader";
}

export function isReaderRole(role: string | null | undefined): boolean {
	return role === "reader" || role === "member" || !role;
}

export function canSign(role: string | null | undefined): boolean {
	return role === "owner" || role === "admin";
}

export function canIntegrate(role: string | null | undefined): boolean {
	return role === "owner" || role === "admin" || role === "integrator";
}

export function canSeeDraft(role: string | null | undefined): boolean {
	return canIntegrate(role);
}
