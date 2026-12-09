// Catálogo de efeitos: a única parte que conhece os arquivos do pixelfx.
// Cada efeito é carregado só quando alguém o toca, para a página não baixar todos de uma vez.
import { PAL } from "../vendor/pixelfx/src/core/index.js";

/** Um módulo de efeito do pixelfx, visto só pelo que o player usa. */
export interface EffectModule {
  readonly meta: {
    readonly size: readonly number[];
    readonly origin?: readonly number[];
    readonly duration?: number;
    readonly loop?: boolean;
    readonly actor?: number;
  };
  /** Como o personagem se move: preparo, congelamento no impacto, volta. */
  readonly act?: unknown;
}

export const EFFECT_GROUPS = {
  disparo: "Disparos e projéteis",
  corpo: "Corpo a corpo",
  magia: "Magia e runas",
  luz: "Luz e cura",
  protecao: "Proteção",
  elemento: "Elementos",
  fusao: "Fusões de elementos",
  sombra: "Sombra e maldição",
  estado: "Estados",
} as const;

export type EffectGroup = keyof typeof EFFECT_GROUPS;

interface Entry {
  readonly name: string;
  readonly description: string;
  readonly group: EffectGroup;
  readonly load: () => Promise<EffectModule>;
}

const entry = (
  group: EffectGroup,
  name: string,
  description: string,
  load: () => Promise<EffectModule>,
): Entry => ({ group, name, description, load });

export const EFFECTS = {
  // disparos
  projetil: entry(
    "disparo",
    "Rajada arcana",
    "Projéteis saem da mão em leque e estouram no alvo um depois do outro.",
    () => import("../vendor/pixelfx/src/fx/arcane/arcane-missiles.js"),
  ),
  tiros: entry(
    "disparo",
    "Tiros de pistola",
    "Três disparos mirados: a arma dá o tranco, o traçado cruza a tela e o alvo sente cada um.",
    () => import("../vendor/pixelfx/src/fx/moves/pistol-shots.js"),
  ),
  feixe: entry(
    "disparo",
    "Feixe arcano",
    "Um feixe contínuo sai da mão e varre o alvo.",
    () => import("../vendor/pixelfx/src/fx/arcane/arcane-beam.js"),
  ),
  "disparo-runico": entry(
    "disparo",
    "Disparo rúnico de precisão",
    "Mira parada, runas se juntam no cano e um disparo longo atravessa o alvo.",
    () => import("./moves/disparo-runico.js"),
  ),
  "pistolas-duplas": entry(
    "disparo",
    "Pistolas duplas",
    "Uma arma em cada mão, disparos alternados em rajada.",
    () => import("./moves/pistolas-duplas.js"),
  ),
  "recarga-runica": entry(
    "disparo",
    "Recarga rúnica",
    "Runas giram sob os pés e a munição se forma de luz na mão.",
    () => import("./moves/recarga-runica.js"),
  ),
  "tiro-supremo": entry(
    "disparo",
    "Tiro supremo",
    "Um círculo se desenha no chão, a energia se junta no cano e um disparo enorme rompe o alvo.",
    () => import("./moves/tiro-supremo.js"),
  ),
  "tiro-de-sniper": entry(
    "disparo",
    "Tiro de sniper",
    "Ajoelhado, a mira laser para no alvo e um único disparo pesado o derruba.",
    () => import("./moves/tiro-de-sniper.js"),
  ),
  "sniper-explosivo": entry(
    "disparo",
    "Sniper explosivo",
    "Uma bala carregada de runas acerta o alvo e explode logo depois.",
    () => import("./moves/sniper-explosivo.js"),
  ),

  flecha: entry(
    "disparo",
    "Flecha",
    "Puxa a corda até o rosto, segura o fôlego e solta.",
    () => import("../vendor/pixelfx/src/fx/moves/arrow-shot.js"),
  ),
  orbe: entry(
    "disparo",
    "Orbe teleguiado",
    "Uma esfera de energia se forma na mão e serpenteia até o alvo.",
    () => import("../vendor/pixelfx/src/fx/projectiles/magic-missile.js"),
  ),
  "bola-de-fogo": entry(
    "disparo",
    "Bola de fogo",
    "Junta o fogo na mão, inclina o corpo e arremessa.",
    () => import("../vendor/pixelfx/src/fx/moves/fireball-throw.js"),
  ),
  "lanca-de-gelo": entry(
    "disparo",
    "Lança de gelo",
    "Uma lança de gelo se forma e é arremessada; o alvo congela.",
    () => import("../vendor/pixelfx/src/fx/moves/ice-lance-throw.js"),
  ),
  // corpo a corpo
  golpe: entry(
    "corpo",
    "Golpe crítico",
    "Um acerto em cheio que explode numa estrela.",
    () => import("../vendor/pixelfx/src/fx/impacts/crit-hit.js"),
  ),
  corte: entry(
    "corpo",
    "Corte",
    "Um arco rápido de lâmina.",
    () => import("../vendor/pixelfx/src/fx/melee/sword-slash.js"),
  ),
  "corte-duplo": entry(
    "corpo",
    "Corte em X",
    "Um corte para baixo e outro para cima que se cruzam.",
    () => import("../vendor/pixelfx/src/fx/melee/double-slash.js"),
  ),
  estocada: entry(
    "corpo",
    "Estocada",
    "Uma perfuração reta e precisa.",
    () => import("../vendor/pixelfx/src/fx/melee/thrust.js"),
  ),
  giro: entry(
    "corpo",
    "Giro",
    "A lâmina dá uma volta inteira em torno da cintura.",
    () => import("../vendor/pixelfx/src/fx/melee/spin-slash.js"),
  ),
  investida: entry(
    "corpo",
    "Investida",
    "Agacha e cruza a tela num borrão, já cortando.",
    () => import("../vendor/pixelfx/src/fx/moves/dash-strike.js"),
  ),
  sequencia: entry(
    "corpo",
    "Sequência de golpes",
    "Três golpes andando para frente, terminando com as duas mãos.",
    () => import("../vendor/pixelfx/src/fx/moves/sword-combo.js"),
  ),
  "golpe-pesado": entry(
    "corpo",
    "Golpe pesado",
    "Um arco grosso que desce por cima e racha o chão.",
    () => import("../vendor/pixelfx/src/fx/melee/heavy-cleave.js"),
  ),
  martelada: entry(
    "corpo",
    "Martelada",
    "Um martelo cai na frente com uma cúpula de força.",
    () => import("../vendor/pixelfx/src/fx/melee/hammer-smash.js"),
  ),
  varredura: entry(
    "corpo",
    "Varredura de lança",
    "Um giro baixo e largo na altura das canelas.",
    () => import("../vendor/pixelfx/src/fx/melee/spear-sweep.js"),
  ),
  ceifa: entry(
    "corpo",
    "Ceifa",
    "Uma lua escura e enorme ceifa a frente devagar.",
    () => import("../vendor/pixelfx/src/fx/melee/scythe-reap.js"),
  ),
  "formas-da-arma": entry(
    "corpo",
    "Formas da arma",
    "A arma muda de forma entre os golpes (cajado, espada, lança) e termina como barreira.",
    () => import("./moves/formas-da-arma.js"),
  ),
  adagas: entry(
    "corpo",
    "Rajada de adagas",
    "Muitos cortes pequenos em todas as direções.",
    () => import("../vendor/pixelfx/src/fx/melee/dagger-flurry.js"),
  ),
  garras: entry(
    "corpo",
    "Garras",
    "Três marcas de garra rasgam de cima para baixo.",
    () => import("../vendor/pixelfx/src/fx/melee/claw-swipe.js"),
  ),
  gancho: entry(
    "corpo",
    "Gancho",
    "Um golpe de baixo para cima que termina numa estrela.",
    () => import("../vendor/pixelfx/src/fx/melee/uppercut.js"),
  ),
  // magia
  explosao: entry(
    "magia",
    "Explosão arcana",
    "A energia se concentra num ponto e estoura em anéis.",
    () => import("../vendor/pixelfx/src/fx/arcane/mana-burst.js"),
  ),
  carga: entry(
    "magia",
    "Carregar energia",
    "Faíscas e anéis se juntam na mão, prontos para disparar.",
    () => import("../vendor/pixelfx/src/fx/arcane/spell-charge.js"),
  ),
  "circulo-runico": entry(
    "magia",
    "Círculo rúnico",
    "Um círculo se desenha no chão, as runas acendem e uma coluna de luz sobe.",
    () => import("../vendor/pixelfx/src/fx/arcane/magic-circle-cast.js"),
  ),
  runas: entry(
    "magia",
    "Runas girando",
    "Um círculo de runas gira no chão, iluminado em sequência.",
    () => import("../vendor/pixelfx/src/fx/arcane/rune-circle.js"),
  ),
  grimorio: entry(
    "magia",
    "Grimório",
    "Runas giram sob os pés enquanto um selo é escrito no ar e explode no alvo.",
    () => import("./moves/grimorio.js"),
  ),
  selo: entry(
    "magia",
    "Selo no ar",
    "Uma pena em brasa desenha um selo no ar, runa por runa.",
    () => import("../vendor/pixelfx/src/fx/shadow/hex-sigil.js"),
  ),
  estrelas: entry(
    "magia",
    "Chuva de estrelas",
    "Estrelas caem numa área, cada uma com um clarão.",
    () => import("../vendor/pixelfx/src/fx/arcane/star-fall.js"),
  ),
  implosao: entry(
    "magia",
    "Implosão",
    "Tudo é sugado para um ponto escuro que colapsa.",
    () => import("../vendor/pixelfx/src/fx/explosions/implosion.js"),
  ),
  teleporte: entry(
    "magia",
    "Teleporte",
    "O corpo se espreme numa linha de luz e some.",
    () => import("../vendor/pixelfx/src/fx/arcane/blink-out.js"),
  ),
  "teleporte-golpe": entry(
    "magia",
    "Teleporte e golpe",
    "Some num lampejo, reaparece colado no alvo e corta.",
    () => import("./moves/teleporte-golpe.js"),
  ),
  piscar: entry(
    "magia",
    "Piscar",
    "Some e reaparece mais à frente, duas vezes seguidas.",
    () => import("./moves/piscar.js"),
  ),

  tempo: entry(
    "magia",
    "Parar o tempo",
    "Um relógio abre, desacelera, congela sem cor e racha.",
    () => import("../vendor/pixelfx/src/fx/arcane/time-stop.js"),
  ),
  // luz e cura
  julgamento: entry(
    "luz",
    "Julgamento",
    "Um raio de luz desce do alto e racha o chão.",
    () => import("../vendor/pixelfx/src/fx/holy/smite.js"),
  ),
  "golpe-sagrado": entry(
    "luz",
    "Golpe sagrado",
    "Ergue as mãos, marca o alvo e baixa um raio de luz sobre ele.",
    () => import("../vendor/pixelfx/src/fx/moves/holy-smite.js"),
  ),
  "pilar-de-luz": entry(
    "luz",
    "Pilar de luz",
    "Um sol se abre no alto e um leque de raios converge no chão.",
    () => import("../vendor/pixelfx/src/fx/holy/holy-pillar.js"),
  ),
  "explosao-solar": entry(
    "luz",
    "Explosão solar",
    "Um sol se acende sobre as mãos erguidas e cai no alvo como um pilar de luz.",
    () => import("./moves/explosao-solar.js"),
  ),
  sol: entry(
    "luz",
    "Sol",
    "Um núcleo branco numa coroa dourada, com raios girando devagar.",
    () => import("../vendor/pixelfx/src/fx/holy/sunburst.js"),
  ),
  eclipse: entry(
    "luz",
    "Sol eclipsado",
    "Uma lua negra cobre o sol; sobra a coroa pálida em volta.",
    () => import("../vendor/pixelfx/src/fx/shadow/eclipse.js"),
  ),
  cura: entry(
    "luz",
    "Cura",
    "Luz sobe pelo corpo e restaura o alvo.",
    () => import("../vendor/pixelfx/src/fx/holy/heal.js"),
  ),
  "cura-em-area": entry(
    "luz",
    "Cura em área",
    "Uma semente de luz afunda no chão e um anel suave se espalha.",
    () => import("../vendor/pixelfx/src/fx/holy/heal-aoe.js"),
  ),
  "cura-runica": entry(
    "luz",
    "Cura rúnica",
    "Runas sob os pés, flores de luz e a cura subindo pelo corpo.",
    () => import("./moves/cura-runica.js"),
  ),
  "cura-a-distancia": entry(
    "luz",
    "Cura à distância",
    "Aponta para um aliado: luz desce sobre ele e flores de cura brotam aos pés dele.",
    () => import("./moves/cura-a-distancia.js"),
  ),
  santuario: entry(
    "luz",
    "Santuário",
    "Crava a luz no chão: um pilar se abre e uma onda de cura se espalha.",
    () => import("./moves/santuario.js"),
  ),

  bencao: entry(
    "luz",
    "Bênção",
    "Um cone de luz desce sobre o personagem.",
    () => import("../vendor/pixelfx/src/fx/holy/blessing.js"),
  ),
  aureola: entry(
    "luz",
    "Auréola",
    "Um anel de luz flutua sobre a cabeça.",
    () => import("../vendor/pixelfx/src/fx/holy/halo.js"),
  ),
  ressurreicao: entry(
    "luz",
    "Ressurreição",
    "Luz cai sobre o corpo caído, asas de luz se abrem e ele levanta.",
    () => import("../vendor/pixelfx/src/fx/holy/resurrection.js"),
  ),
  // proteção
  "escudo-de-luz": entry(
    "protecao",
    "Escudo de luz",
    "Uma bolha dourada envolve o personagem.",
    () => import("../vendor/pixelfx/src/fx/holy/divine-shield.js"),
  ),
  bloqueio: entry(
    "protecao",
    "Bloqueio",
    "Um golpe para numa meia-cúpula de energia na frente do corpo.",
    () => import("../vendor/pixelfx/src/fx/impacts/shield-block.js"),
  ),
  barreira: entry(
    "protecao",
    "Barreira",
    "Uma cúpula de placas de energia segura os tiros que chegam.",
    () => import("../vendor/pixelfx/src/fx/scifi/force-field.js"),
  ),
  // elementos
  "anel-de-fogo": entry(
    "elemento",
    "Anel de fogo",
    "Chamas correm pelo chão em anel a partir dos pés.",
    () => import("../vendor/pixelfx/src/fx/fire/fire-ring.js"),
  ),
  "coluna-de-fogo": entry(
    "elemento",
    "Coluna de fogo",
    "O chão racha e uma coluna de fogo branco-quente explode para cima.",
    () => import("../vendor/pixelfx/src/fx/fire/flame-pillar.js"),
  ),
  meteoro: entry(
    "elemento",
    "Meteoro",
    "Um longo canto, um círculo no chão e uma rocha em chamas cai do céu.",
    () => import("../vendor/pixelfx/src/fx/moves/meteor-call.js"),
  ),
  "nova-de-gelo": entry(
    "elemento",
    "Nova de gelo",
    "Um floco de neve gira e três anéis de cristais de gelo se abrem.",
    () => import("../vendor/pixelfx/src/fx/ice/frost-nova.js"),
  ),
  "espinhos-de-gelo": entry(
    "elemento",
    "Espinhos de gelo",
    "Uma linha de gelo corre pelo chão e lâminas brotam atrás dela.",
    () => import("../vendor/pixelfx/src/fx/ice/ice-spikes.js"),
  ),
  relampago: entry(
    "elemento",
    "Relâmpago",
    "Ergue o braço, um selo acende sob o alvo e um raio grosso desce.",
    () => import("../vendor/pixelfx/src/fx/moves/lightning-call.js"),
  ),
  corrente: entry(
    "elemento",
    "Corrente elétrica",
    "Um raio salta da mão e passa por três alvos.",
    () => import("../vendor/pixelfx/src/fx/lightning/chain-lightning.js"),
  ),
  trovao: entry(
    "elemento",
    "Trovão",
    "Um estrondo em volta do personagem com raios cravando no chão.",
    () => import("../vendor/pixelfx/src/fx/lightning/thunderclap.js"),
  ),
  pisao: entry(
    "elemento",
    "Pisão de terra",
    "O pé desce, o chão se ergue sob o alvo e uma estaca de pedra sobe.",
    () => import("../vendor/pixelfx/src/fx/moves/earth-stomp.js"),
  ),
  terremoto: entry(
    "elemento",
    "Terremoto",
    "O chão treme três vezes e uma fenda se abre brilhando.",
    () => import("../vendor/pixelfx/src/fx/nature/quake.js"),
  ),
  tornado: entry(
    "elemento",
    "Tornado",
    "Um funil de vento girando, com relâmpagos no topo.",
    () => import("../vendor/pixelfx/src/fx/nature/tornado.js"),
  ),
  onda: entry(
    "elemento",
    "Onda",
    "Uma onda cresce, faz um tubo e quebra em espuma.",
    () => import("../vendor/pixelfx/src/fx/water/wave-crash.js"),
  ),
  "nuvem-toxica": entry(
    "elemento",
    "Nuvem tóxica",
    "Um miasma rasteiro que brilha por dentro.",
    () => import("../vendor/pixelfx/src/fx/nature/poison-cloud.js"),
  ),
  acido: entry(
    "elemento",
    "Ácido",
    "Uma gota de ácido espirra e corrói um buraco fumegante.",
    () => import("../vendor/pixelfx/src/fx/nature/acid-splash.js"),
  ),
  raizes: entry(
    "elemento",
    "Raízes",
    "Raízes rompem o chão e prendem as pernas.",
    () => import("../vendor/pixelfx/src/fx/nature/root-snare.js"),
  ),
  espinhos: entry(
    "elemento",
    "Espinhos",
    "Uma fenda corre pelo chão e espinhos brotam um depois do outro.",
    () => import("../vendor/pixelfx/src/fx/nature/thorns.js"),
  ),
  "lamina-fogo-e-gelo": entry(
    "fusao",
    "Lâmina de fogo e gelo",
    "Um corte de fogo e, no rastro dele, espinhos de gelo até o alvo.",
    () => import("./moves/lamina-fogo-e-gelo.js"),
  ),
  "fusao-vapor": entry(
    "fusao",
    "Fogo e gelo: vapor",
    "Bola de fogo e lança de gelo voam juntas e explodem em vapor.",
    () => import("./moves/fusao-vapor.js"),
  ),
  "fusao-tempestade": entry(
    "fusao",
    "Água e raio: tempestade",
    "Uma onda varre o alvo e um raio cai na água.",
    () => import("./moves/fusao-tempestade.js"),
  ),
  "fusao-tornado-de-fogo": entry(
    "fusao",
    "Vento e fogo: tornado de fogo",
    "Um redemoinho se levanta no alvo e pega fogo.",
    () => import("./moves/fusao-tornado-de-fogo.js"),
  ),
  "fusao-magma": entry(
    "fusao",
    "Terra e fogo: magma",
    "Rocha incandescente rompe o chão e uma coluna de fogo sobe.",
    () => import("./moves/fusao-magma.js"),
  ),
  "fusao-nevasca": entry(
    "fusao",
    "Gelo e vento: nevasca",
    "Um redemoinho de neve envolve o alvo e explode em gelo.",
    () => import("./moves/fusao-nevasca.js"),
  ),

  // sombra
  "explosao-sombria": entry(
    "sombra",
    "Explosão sombria",
    "Um núcleo pulsa, uma estrela negra corta um clarão violeta e explode.",
    () => import("../vendor/pixelfx/src/fx/shadow/dark-explosion.js"),
  ),
  tentaculos: entry(
    "sombra",
    "Tentáculos",
    "Uma poça escura se abre e tentáculos chicoteiam para fora.",
    () => import("../vendor/pixelfx/src/fx/shadow/shadow-tendrils.js"),
  ),
  maos: entry(
    "sombra",
    "Mãos das sombras",
    "Braços de sombra saem de uma poça e agarram.",
    () => import("../vendor/pixelfx/src/fx/shadow/grasping-hands.js"),
  ),
  maldicao: entry(
    "sombra",
    "Maldição",
    "Uma caveira desce sobre a cabeça e a maldição escorre pelo corpo.",
    () => import("../vendor/pixelfx/src/fx/shadow/curse.js"),
  ),
  "drenar-vida": entry(
    "sombra",
    "Drenar vida",
    "O alvo sangra orbes vermelhos que voltam para quem lançou.",
    () => import("../vendor/pixelfx/src/fx/shadow/life-steal.js"),
  ),
  vazio: entry(
    "sombra",
    "Orbe do vazio",
    "Uma esfera negra suga tudo em volta num redemoinho.",
    () => import("../vendor/pixelfx/src/fx/shadow/void-orb.js"),
  ),
  // estados
  queimando: entry(
    "estado",
    "Queimando",
    "Pequenas chamas lambem o corpo.",
    () => import("../vendor/pixelfx/src/fx/status/burning.js"),
  ),
  congelado: entry(
    "estado",
    "Congelado",
    "Geada sobe pelo corpo e pingentes de gelo pendem.",
    () => import("../vendor/pixelfx/src/fx/status/frozen.js"),
  ),
  envenenado: entry(
    "estado",
    "Envenenado",
    "Verde sobe em ondas e veias escuras se espalham.",
    () => import("../vendor/pixelfx/src/fx/status/poisoned.js"),
  ),
  sangrando: entry(
    "estado",
    "Sangrando",
    "Gotas escorrem de três feridas.",
    () => import("../vendor/pixelfx/src/fx/status/bleeding.js"),
  ),
  furia: entry(
    "estado",
    "Fúria",
    "O corpo treme a cada batida e os olhos queimam.",
    () => import("../vendor/pixelfx/src/fx/status/rage.js"),
  ),
  velocidade: entry(
    "estado",
    "Velocidade",
    "Imagens residuais ficam para trás e linhas de vento passam.",
    () => import("../vendor/pixelfx/src/fx/status/haste.js"),
  ),
  lentidao: entry(
    "estado",
    "Lentidão",
    "Um relógio atrás da cabeça anda em passos pesados.",
    () => import("../vendor/pixelfx/src/fx/status/slowed.js"),
  ),
  atordoado: entry(
    "estado",
    "Atordoado",
    "Estrelas giram em volta da cabeça.",
    () => import("../vendor/pixelfx/src/fx/status/stunned.js"),
  ),
} as const satisfies Record<string, Entry>;

export type EffectKey = keyof typeof EFFECTS;

export const EFFECT_KEYS = Object.keys(EFFECTS) as EffectKey[];

export const isEffectKey = (key: unknown): key is EffectKey =>
  typeof key === "string" && Object.hasOwn(EFFECTS, key);

const cache = new Map<EffectKey, Promise<EffectModule>>();

/** Carrega (uma vez) o módulo do efeito. */
export function loadEffect(key: EffectKey): Promise<EffectModule> {
  let p = cache.get(key);
  if (!p) {
    p = EFFECTS[key].load();
    cache.set(key, p);
  }
  return p;
}

/** Paletas do pixelfx, do tom mais escuro ao mais claro. */
export const PALETTES: Readonly<Record<string, readonly string[]>> = PAL;
