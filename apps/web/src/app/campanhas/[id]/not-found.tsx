import Link from "next/link";

export default function CampanhaNaoEncontrada() {
  return (
    <section className="mx-auto max-w-md py-20 text-center">
      <h1 className="font-display text-3xl">Campanha não encontrada</h1>
      <p className="mt-3 text-pergaminho/70">Ela não existe ou você não faz parte dela.</p>
      <Link href="/campanhas" className="mt-6 inline-block text-arcano-300 hover:text-pergaminho">
        Voltar para minhas campanhas
      </Link>
    </section>
  );
}
