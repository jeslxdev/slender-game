// Falas do atendente da Rodovia 47. O texto é a legenda e também o guião da
// voz: depois de o alterar, rode `node art/voice.mjs` para gravar de novo.
export const SPEECH = {
  greet: {
    noite: "Boa noite. Não costuma passar ninguém a esta hora.",
    parado: "Você não devia ter parado aqui.",
    dinheiro: "Paga em dinheiro. Ele não aceita outra coisa.",
    ontem: "Já vi você antes. Ontem. E anteontem.",
    mata: "Não olhe para a mata enquanto eu estiver falando.",
    atras: "Veio sem ninguém? Então quem está atrás de você?",
    passos: "Eu conheço os seus passos. Escuto todos eles daqui.",
    fregues: "O último freguês ainda está lá fora. Em pedaços.",
  },
  thanks: {
    volte: "Volte sempre. Você vai voltar.",
    troco: "Guarde o troco. Vai precisar.",
    salvar: "Isso não vai salvar você.",
  },
  // Cada item tem a sua resposta, que alterna com os agradecimentos.
  battery: { luz: "A luz só mostra a ele onde você está." },
  drink: { beba: "Beba. Correr não adianta. Mas beba." },
  gallon: { galao: "Encha o galão. A estrada não termina." },
  salt: { sal: "Ele gosta de quem compra sal." },
  broke: {
    falta: "Falta dinheiro. Os carros na pista têm carteiras.",
    donos: "Falta dinheiro. Os donos dos carros não precisam mais dele.",
  },
  owned: { tem: "Você já tem um galão." },
  leave: {
    corra: "Não corra. Ele gosta quando correm.",
    porta: "A porta abre. Sair é outra coisa.",
    ate: "Até ontem.",
  },
};

const last = {};
/** Sorteia uma fala sem repetir a anterior da mesma ocasião. */
export function pickLine(occasion, random = Math.random) {
  const ids = Object.keys(SPEECH[occasion]);
  const fresh = ids.length > 1 ? ids.filter((id) => id !== last[occasion]) : ids;
  const id = fresh[Math.floor(random() * fresh.length)];
  last[occasion] = id;
  return { id, text: SPEECH[occasion][id] };
}
export const thankFor = (item, random = Math.random) => pickLine(random() < .6 ? item : "thanks", random);
export const caption = ({ text }) => "— " + text;
