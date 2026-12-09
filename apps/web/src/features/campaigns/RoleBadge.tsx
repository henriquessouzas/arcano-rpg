import { ROLE_LABEL, isGameMaster, type CampaignRole } from "./schema";

export function RoleBadge({ role }: { role: CampaignRole }) {
  return (
    <span
      className={`rounded-full border px-2 py-0.5 text-xs ${
        isGameMaster(role)
          ? "border-ouro-400/40 bg-ouro-400/10 text-ouro-400"
          : "border-pergaminho/15 bg-pergaminho/5 text-pergaminho/70"
      }`}
    >
      {ROLE_LABEL[role]}
    </span>
  );
}
