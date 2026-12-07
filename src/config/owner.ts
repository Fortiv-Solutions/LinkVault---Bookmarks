/** The single user of this library. */
export const OWNER = {
  name: "Dhanesh Mahto",
};

export function ownerInitials(name = OWNER.name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
}
