import type { Metadata } from "next";
import Link from "next/link";
import { NoteEditor } from "@/features/notes/NoteEditor";
import { editorOptions } from "@/features/notes/queries";
import { requireSession } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Nova anotação" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function NovaAnotacaoPage({ searchParams }: Props) {
  const params = await searchParams;
  const { session, supabase } = await requireSession("/anotacoes/nova");
  const options = await editorOptions(supabase, session.userId);
  // só aceita mesa e personagem que o usuário realmente tem
  const mesa = one(params.mesa);
  const personagem = one(params.personagem);
  const character = options.characters.find((c) => c.id === personagem);
  const campaignId =
    options.campaigns.find((c) => c.id === mesa)?.id ?? character?.campaignId ?? null;

  return (
    <div className="grid gap-6 py-12">
      <header>
        <Link href="/anotacoes" className="text-sm text-pergaminho/50 hover:text-pergaminho">
          ← Anotações
        </Link>
        <h1 className="mt-3 font-display text-3xl">Nova anotação</h1>
      </header>
      <NoteEditor
        noteId={null}
        options={options}
        initial={{
          title: "",
          body: "",
          campaignId,
          characterId: character?.id ?? null,
          visibility: "privada",
          pinned: false,
          shareWith: [],
        }}
      />
    </div>
  );
}
