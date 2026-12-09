import type { Metadata } from "next";
import Link from "next/link";
import { previewInvite } from "@/features/campaigns/queries";
import { ROLE_LABEL } from "@/features/campaigns/schema";
import { requireSession } from "@/lib/supabase/session";
import { AcceptForm } from "./AcceptForm";

export const metadata: Metadata = { title: "Convite" };

export default async function ConvitePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { supabase } = await requireSession(`/convite/${code}`);
  const invite = await previewInvite(supabase, code);

  return (
    <section className="mx-auto max-w-md py-20 text-center">
      {invite?.isValid ? (
        <>
          <p className="text-sm font-medium tracking-wide text-arcano-400">Convite</p>
          <h1 className="mt-3 font-display text-3xl">{invite.campaignName}</h1>
          <p className="mt-3 text-pergaminho/70">
            Você vai entrar como <strong>{ROLE_LABEL[invite.role].toLowerCase()}</strong>.
          </p>
          <AcceptForm code={code} />
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl">Convite indisponível</h1>
          <p className="mt-3 text-pergaminho/70">
            {invite
              ? "Este convite expirou ou atingiu o limite de usos."
              : "Este convite não existe."}{" "}
            Peça um novo link ao mestre.
          </p>
          <Link
            href="/campanhas"
            className="mt-6 inline-block text-arcano-300 hover:text-pergaminho"
          >
            Ir para minhas campanhas
          </Link>
        </>
      )}
    </section>
  );
}
