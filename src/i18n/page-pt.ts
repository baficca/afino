// Static page copy, written into the HTML of /pt/ at build time. Values
// marked "HTML" may contain markup; the rest is plain text.

import { HTML_LANG_BY_LANGUAGE, type Language } from "./language";

export const pagePt = {
  language: "pt" as Language,
  htmlLang: HTML_LANG_BY_LANGUAGE.pt,
  title: "Afino · Afinador online, sem anúncios",
  description: "Afinador online e sem anúncios, para qualquer instrumento. Mostra, ao vivo, como encontra a nota.",
  tunerLabel: "Afinador",
  presetMenuLabel: "Instrumento",
  a4PanelLabel: "Calibração do Lá (A4)",
  a4PanelTitle: "Calibração · A4",
  decreaseA4: "Diminuir 1 Hz",
  increaseA4: "Aumentar 1 Hz",
  howItWorksLink: "Como funciona",
  explanationLabel: "Como funciona",
  /** Id of the explanation section, the target of the "Como funciona" link. */
  explanationAnchor: "como-funciona",
  languageMenuLabel: "Idioma",
  stringsLabel: "Cordas",
  seeAlgorithm: "Ver o algoritmo",
  /** Turns the sand behind the tuner on and off; the button itself says which. */
  sandButtonLabel: "Areia no fundo",
  drawerLabel: "O algoritmo",
  drawerTabsLabel: "Algoritmo",
  yinTab: "YIN",
  fftTab: "Comparar com FFT",
  close: "Fechar",
  chartInfoLabel: "Sobre este gráfico",
  /** Footer links. */
  repositoryLink: "Código no GitHub",
  /** Followed by the portfolio link, "thebarba.dev". */
  madeBy: "Feito por",
  periodChartTitle: "Onda",
  /** HTML */
  periodChartTip:
    "<p><strong>O período detectado.</strong> O trecho destacado é um período: a parte da onda que se repete. Quanto mais curto o período, mais aguda a nota.</p>",
  cmndfChartTitle: "Onde a onda se repete",
  /** HTML */
  cmndfChartTip:
    '<p><strong>CMNDF.</strong> O YIN compara a onda com uma cópia dela mesma, deslocada um pouco de cada vez, e mede o quanto as duas diferem. Perto de 1, não se parecem; perto de 0, a cópia se encaixa.</p><p>A onda se repete a cada ciclo, então a curva tem vários vales. O primeiro abaixo do limiar é um ciclo: o período da nota.</p><p class="term">CMNDF: função de diferença normalizada pela média acumulada.</p>',
  spectrumChartTitle: "Espectro",
  /** HTML */
  spectrumChartTip:
    "<p><strong>O pico mais alto nem sempre é a nota.</strong> O espectro mostra a força de cada frequência no som. A corda soa a nota e seus harmônicos juntos, e o pico mais alto às vezes é um harmônico, uma oitava acima. O YIN não cai nessa.</p>",
};

export type PageText = typeof pagePt;
