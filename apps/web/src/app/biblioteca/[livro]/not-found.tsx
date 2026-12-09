import Link from "next/link";

export default function LivroNaoEncontrado() {
  return (
    <section className="mx-auto max-w-md py-20 text-center">
      <h1 className="font-display text-3xl">Página não encontrada</h1>
      <p className="mt-3 text-pergaminho/70">Ela não existe ou não está aberta para você.</p>
      <Link href="/biblioteca" className="mt-6 inline-block text-arcano-300 hover:text-pergaminho">
        Voltar para a biblioteca
      </Link>
    </section>
  );
}
