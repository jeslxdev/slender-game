// A página recolhida fica na mão por alguns segundos, com o jogo a correr.
export const readingTime = text => 4.5 + text.length / 13;

export function createReader(host) {
  const box = document.createElement("aside"), paper = document.createElement("canvas"),
    words = document.createElement("div"), title = document.createElement("b"),
    text = document.createElement("p"), hint = document.createElement("small");
  box.id = "paper";
  box.hidden = true;
  words.append(title, text, hint);
  box.append(paper, words);
  host.append(box);
  let until = 0;
  return {
    get open() {
      return !box.hidden;
    },
    show(image, page, time, tip) {
      paper.width = image.width / 2;
      paper.height = image.height / 2;
      paper.getContext("2d").drawImage(image, 0, 0, paper.width, paper.height);
      title.textContent = page[2];
      text.textContent = page[3];
      hint.textContent = tip;
      until = time + readingTime(page[3]);
      box.hidden = true;
      // Força o recomeço da animação quando outra página já estava aberta.
      void box.offsetWidth;
      box.hidden = false;
    },
    /** Baixa a página no fim do tempo ou quando ele aparece por perto. */
    update(time, threat) {
      if (!box.hidden && (time >= until || threat > .4)) box.hidden = true;
    },
    close() {
      box.hidden = true;
    },
  };
}
