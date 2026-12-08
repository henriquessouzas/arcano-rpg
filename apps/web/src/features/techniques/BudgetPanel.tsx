import {
  assessTechnique,
  castCost,
  energyStars,
  learningInfo,
  ranksAbove,
  techniqueIssues,
  type BudgetReport,
  type Ruleset,
  type Technique,
  type TechniqueOwner,
} from "@arcano/rules";

const VERDICT: Record<BudgetReport["verdict"], { text: string; className: string }> = {
  abaixo: { text: "Abaixo da curva", className: "border-sky-400/40 bg-sky-400/10 text-sky-300" },
  dentro: {
    text: "Dentro da curva",
    className: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  },
  acima: {
    text: "Acima da curva",
    className: "border-sangue-400/40 bg-sangue-400/10 text-sangue-400",
  },
  "sem-referencia": {
    text: "Sem medida de dano",
    className: "border-white/15 bg-white/5 text-white/70",
  },
};

const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function budgetOf(ruleset: Ruleset, t: Technique): BudgetReport {
  const stars = t.synthesisWith ? energyStars(ruleset, t.energy, t.synthesisWith) : undefined;
  return assessTechnique(ruleset, t, stars === undefined ? {} : { stars });
}

export function VerdictBadge({ report }: { report: BudgetReport }) {
  const v = VERDICT[report.verdict];
  return (
    <span className={`inline-block rounded-full border px-3 py-1 text-sm ${v.className}`}>
      {v.text}
      {report.verdict !== "sem-referencia" && ` · ${Math.round(report.ratio * 100)}%`}
    </span>
  );
}

/**
 * Como a técnica fica na régua do rank: veredito, referência ajustada, cada ajuste aplicado,
 * como aprender e os problemas para este personagem.
 */
export function BudgetPanel({
  ruleset,
  technique,
  owner,
}: {
  ruleset: Ruleset;
  technique: Technique;
  owner?: TechniqueOwner;
}) {
  const report = budgetOf(ruleset, technique);
  const ref = report.reference;
  const learning = owner ? learningInfo(ruleset, technique, owner.affinities) : undefined;
  const above = owner ? ranksAbove(ruleset, technique, owner.rank) : 0;
  const issues = owner ? techniqueIssues(ruleset, technique, owner) : [];

  return (
    <section
      className="grid gap-4 rounded-2xl border border-white/10 bg-breu-900/70 p-5 text-sm"
      aria-live="polite"
    >
      <div>
        <h3 className="font-display text-lg text-arcano-300">Orçamento</h3>
        <div className="mt-2">
          <VerdictBadge report={report} />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-y-1">
        <dt className="text-white/60">Média da técnica</dt>
        <dd className="text-right tabular-nums">
          {fmt(report.average)} por {report.cost}
        </dd>
        {ref && (
          <>
            <dt className="text-white/60">Esperado</dt>
            <dd className="text-right tabular-nums">
              {fmt(ref.dice)}d{ref.sides} ({fmt(ref.average)}) por {fmt(ref.cost)}
            </dd>
          </>
        )}
        {above > 0 && owner && (
          <>
            <dt className="text-white/60">Custo para você</dt>
            <dd className="text-right tabular-nums">{castCost(ruleset, technique, owner.rank)}</dd>
          </>
        )}
      </dl>

      {report.lines.length > 0 && (
        <ul className="grid gap-1 text-white/70">
          {report.lines.map((line) => (
            <li key={line.text} className="flex gap-2">
              <span aria-hidden className="text-arcano-300">
                ›
              </span>
              {line.text}
            </li>
          ))}
        </ul>
      )}

      {learning && (
        <p className="rounded-xl border border-white/10 px-3 py-2 text-white/70">
          Aprender: {learning.dc !== undefined ? `CD ${learning.dc}, ` : ""}
          {learning.progressNeeded} sucessos
          {!learning.sameAffinity && " (energia fora das suas afinidades)"}.
        </p>
      )}

      {issues.length > 0 && (
        <ul className="grid gap-2">
          {issues.map((issue, i) => (
            <li
              key={`${issue.code}-${i}`}
              className={`rounded-xl border px-3 py-2 ${
                issue.severity === "erro"
                  ? "border-sangue-400/40 bg-sangue-400/10 text-sangue-400"
                  : "border-ouro-400/30 bg-ouro-400/5 text-ouro-400"
              }`}
            >
              {issue.message}
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-white/40">
        O mestre pode aprovar fora da curva; o aviso só deixa a decisão visível.
      </p>
    </section>
  );
}
