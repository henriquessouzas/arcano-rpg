import Link from "next/link";

const features = [
  {
    title: "Fichas que se validam sozinhas",
    text: "O motor de regras confere pontos, limites e afinidades enquanto o jogador cria, antes de chegar ao mestre.",
  },
  {
    title: "Campanhas com papéis",
    text: "Mestre e jogadores veem só o que devem ver. As permissões moram no banco, não na tela.",
  },
  {
    title: "Regras da sua mesa",
    text: "Atributos, energias, ranks e fórmulas vêm de um ruleset editável, não do código.",
  },
];

export default function Home() {
  return (
    <>
      <section className="py-20 text-center sm:py-28">
        <p className="text-sm uppercase tracking-[0.3em] text-arcano-400">Plataforma de RPG</p>
        <h1 className="mt-4 font-display text-4xl leading-tight sm:text-6xl">
          Do rascunho à ficha aprovada,
          <br />
          <span className="text-arcano-300">sem planilha no meio.</span>
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-white/70">
          Crie personagens guiado pelas regras da mesa, envie para o mestre revisar e acompanhe a
          campanha num só lugar.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link
            href="/criar-personagem"
            className="press inline-block rounded-full bg-arcano-500 px-7 py-3 font-medium text-white hover:bg-arcano-400"
          >
            Experimentar a criação de personagem
          </Link>
          <Link
            href="/campanhas"
            className="press inline-block rounded-full border border-white/15 px-7 py-3 font-medium text-white/85 hover:border-arcano-400 hover:text-white"
          >
            Abrir uma campanha
          </Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((f) => (
          <article
            key={f.title}
            className="lift rounded-2xl border border-white/10 bg-breu-900/70 p-6"
          >
            <h2 className="font-display text-lg text-arcano-300">{f.title}</h2>
            <p className="mt-2 text-sm text-white/70">{f.text}</p>
          </article>
        ))}
      </section>
    </>
  );
}
