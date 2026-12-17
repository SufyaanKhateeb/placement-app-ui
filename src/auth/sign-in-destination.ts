export const homeEntry = {
    student: "/login?from=%2F",
    admin: "/admin/login?from=%2F",
    register: "/register?from=%2F",
};

export function isCoordinatorPreview(search: string) {
    return new URLSearchParams(search).get("view") === "coordinator";
}

export function userSignInDestination(search: string) {
    const from = new URLSearchParams(search).get("from");
    if (from === "/") return "/";
    if (from && /^\/(?:forms(?:\/\d+)?|protected|admin\/invitation)$/.test(from)) return from;
    return "/forms";
}
