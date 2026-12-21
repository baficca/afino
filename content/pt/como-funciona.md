# Como o Afino encontra a nota

<!-- Cada bloco: "## título", um comentário fig: com a ilustração e, se houver,
     um comentário live: com a aba da gaveta e o texto do link.
     Um comentário term: define uma palavra que o texto marca como
     [palavra](term:chave), a primeira vez que ela aparece. -->

## Quando tocamos uma corda, o que acontece?

<!-- fig: string -->
<!-- term: frequency | Quantas vezes por segundo a onda se repete. Quanto mais repetições, mais aguda a nota. -->
<!-- term: hertz | A unidade da frequência. 1 Hz é uma repetição por segundo. -->

Quando uma corda é tocada, ela balança rapidamente de um lado pro outro, e isso empurra o ar exatamente no mesmo ritmo. Se a gente acompanhar o meio da corda ao longo do tempo, ele faz o desenho de uma onda conforme ela balança, e a quantidade dessas idas e vindas que cabem em um segundo é a [frequência](term:frequency), que é medida em [hertz (Hz)](term:hertz), e cada nota tem a sua. A corda Lá solta do violão, por exemplo, faz 110 por segundo.

## O afinador mede a onda sonora

<!-- fig: samples -->
<!-- term: measurement | Uma leitura da pressão do ar, feita em um único instante. Juntas, elas desenham a onda. -->

O microfone recebe e mede a pressão do ar que chega nele em intervalos fixos. Aqui estamos falando de, normalmente, 44 ou 48 mil vezes por segundo. Por fim, a única informação que o afinador recebe é essa lista de [medições](term:measurement), que neste caso seriam os pontos representados no desenho abaixo.

## Você sabia que uma única corda toca várias notas ao mesmo tempo?

<!-- fig: harmonics -->
<!-- term: fundamental | A menor frequência do som, a que dá nome à nota. -->
<!-- term: harmonics | Frequências acima da fundamental que soam junto com ela, em múltiplos exatos dela: o dobro, o triplo e assim por diante. -->

Voltando à corda Lá solta, por exemplo: quando tocada, ela inteira vibra na nota Lá, a [fundamental](term:fundamental), mas, ao mesmo tempo, pedaços menores dela vibram no dobro, no triplo, no quádruplo da frequência dela e assim por diante. Estes são os famosos [harmônicos](term:harmonics). É a mistura deles que faz o violão soar diferente de um piano tocando exatamente a mesma nota. No violão de nylon, por exemplo, o segundo harmônico costuma ser mais forte que a fundamental.

## Por que os afinadores mais comuns e simples falham?

<!-- fig: fft -->
<!-- live: fft | Veja isso acontecendo ao vivo ↑ -->
<!-- term: fft | Transformada rápida de Fourier (Fast Fourier Transform). Um método que separa um som nas suas frequências e diz o quanto cada uma é forte. -->
<!-- term: octave | O salto de uma nota até a próxima com o mesmo nome. Subir uma oitava dobra a frequência. -->

A forma mais conhecida e simples de analisar um som que chega é a [FFT](term:fft). Esse algoritmo separa o sinal nas frequências que o formam. Num afinador mais simples, usando a FFT por trás, a nota escolhida é a mais forte, e daí vem o problema: quando o segundo harmônico é o mais forte, o afinador acaba apontando uma nota uma [oitava](term:octave) acima. Nas cordas graves do violão, isso acontece o tempo todo.

## O algoritmo escolhido para o Afino

<!-- fig: slide -->
<!-- term: cycle | Uma repetição completa da onda. -->
<!-- term: period | O tempo que um ciclo leva. Quanto menor o período, mais aguda a nota. -->

O algoritmo que o Afino usa por baixo do capô se chama YIN. Ele foi criado por Alain de Cheveigné e Hideki Kawahara e foi publicado em 2002 ([artigo original](https://doi.org/10.1121/1.1458024)). A diferença pra FFT é que aqui o algoritmo não procura a nota mais forte: ele mede quanto tempo a onda leva pra se repetir. Ele desliza uma cópia da onda sobre a original e, a cada passo, vê o quanto as duas diferem. Quando a cópia se encaixa, a diferença que fica é quase zero, e o quanto a cópia deslizou é a duração de um [ciclo](term:cycle), ou seja, o [período](term:period).

## E qual é a escolha certa?

<!-- fig: dips -->
<!-- live: yin | Veja essa curva ao vivo ↑ -->
<!-- term: dip | Um ponto em que a curva chega perto de zero, o que significa que a cópia se encaixa na onda. -->
<!-- term: threshold | O valor de corte. Só contam os vales que descem abaixo dele. -->

Se nós marcarmos a diferença para cada deslocamento, aparece uma curva com vários [vales](term:dip), porque a onda também se encaixa depois de dois ciclos, de três e assim por diante. O YIN fica com o primeiro vale que passa abaixo de um [limiar](term:threshold). Desse jeito, é possível ele pular os vales rasos que vêm antes e os encaixes de dois ou três ciclos que vêm depois, que dariam uma oitava errada.

## E se a resposta estiver entre duas medições?

<!-- fig: parabola -->
<!-- term: cents | Uma unidade para distâncias minúsculas entre notas. 100 cents formam um semitom. -->

O encaixe perfeito quase nunca cai exatamente em cima de uma medição; ele fica entre duas. O YIN pega a medição mais baixa do vale e as duas vizinhas, passa uma curva suave pelos três pontos e usa o fundo dela. Sem esse passo, o erro nas cordas agudas chegaria a alguns [cents](term:cents).

## Tá, mas como o afinador transforma isso em nota?

<!-- fig: ruler -->
<!-- term: semitone | O menor passo entre duas notas no piano, como de Mi para Fá. -->

Depois que se sabe quanto dura um ciclo, a frequência é uma divisão: quantos ciclos cabem em um segundo. O que o Afino faz é achar a nota mais próxima de acordo com a frequência e medir a distância até ela em cents (um cent é um centésimo de [semitom](term:semitone)). Essa distância é exatamente o que o anel lá em cima mostra.
