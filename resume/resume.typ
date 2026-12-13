#set document(title: "Amir Parsa Rabiei | Curriculum Vitae", author: "Amir Parsa Rabiei", date: none)
#set page(paper: "a4", margin: (x: 16mm, y: 14mm))

#let ink = rgb("#141626")
#let accent = rgb("#5342b3")
#let muted = rgb("#495164")
#let line-color = rgb("#cfd0de")
#set text(font: ("Liberation Sans", "DejaVu Sans"), size: 10.8pt, fill: rgb("#303646"), lang: "en")
#set par(leading: 0.61em, spacing: 0pt)
#show link: set text(fill: accent)
#show heading.where(level: 1): it => block(above: 23pt, below: 14pt, width: 100%)[
  #grid(columns: (auto, 1fr), gutter: 10pt, align: horizon,
    text(size: 10pt, weight: "bold", tracking: 0.65pt, fill: accent, upper(it.body)),
    line(length: 100%, stroke: 0.6pt + line-color),
  )
]

#let entry(name, meta, body: none) = block(above: 14pt, below: 0pt, width: 100%)[
  #grid(columns: (1fr, auto), gutter: 5pt, align: horizon,
    text(size: 11.25pt, fill: ink, name),
    text(size: 9.5pt, fill: muted, meta),
  )
  #if body != none {
    v(8pt)
    body
  }
]

#let archive = "https://github.com/AmirInit/ChatArchive-Extension"
#let windscribe = "https://github.com/Windscribe/browser-extension-mv3/pull/8"
#let life = "https://github.com/AmirInit/Amirinit"
#let lab = "https://amirinit.github.io/Amirinit/"
#let bert = "https://arxiv.org/abs/2412.05591"
#let bert-rg = "https://www.researchgate.net/publication/386140009_BERTCaps_BERT_Capsule_for_Persian_Multi-Domain_Sentiment_Analysis"
#let gan = "https://www.researchgate.net/publication/391561422_A_survey_of_generative_adversarial_network_on_next_generation_network"
#let paper = "https://isnac.ir/show-paper/50740"
#let isca = "https://www.iscanews.ir/news/1206733/"
#let pana = "https://www.pana.ir/%D8%A8%D8%AE%D8%B4-%D8%A7%D8%AE%D8%A8%D8%A7%D8%B1-2/623615-%DA%A9%D8%B3%D8%A8-%D8%B1%D8%AA%D8%A8%D9%87-%D9%87%D8%A7%DB%8C-%D8%A8%D8%B1%D8%AA%D8%B1-%D8%A7%D8%B3%D8%AA%D8%A7%D9%86%DB%8C-%D8%AA%D9%88%D8%B3%D8%B7"
#let ana = "https://ana.ir/fa/news/889549/"
#let alvand = "https://amirinit.github.io/media/alvand/"
#let researchgate = "https://www.researchgate.net/profile/Amirparsa-Rabiei"

#grid(columns: (1fr, auto), align: (horizon + left, horizon + right),
  [
    #text(size: 31pt, weight: "bold", tracking: -0.75pt, fill: ink)[Amir Parsa Rabiei#text(fill: accent)[.]]
    #v(12pt)
    #text(size: 13pt, fill: muted)[AI research & security engineering]
  ],
  [
    #set text(size: 9.5pt)
    #link("mailto:amirparsarabii@gmail.com")[amirparsarabii\@gmail.com] \
    #link("https://amirinit.github.io/")[amirinit.github.io] \
    #link("https://github.com/AmirInit")[GitHub] · #link(researchgate)[ResearchGate]
  ],
)

#v(17pt)
I’m a computer engineering student with experience in AI consulting and security operations. My research explores how models interpret Persian product reviews, recognize faces from partial images and predict service quality in mobile networks.

= Selected research
#entry([*BERTCaps: BERT Capsule for Persian Multi-Domain Sentiment Analysis*], [#link(bert)[arXiv] · #link(bert-rg)[ResearchGate]], body: [
  Co-authored a 2024 study combining BERT and capsule networks. On Persian reviews from Digikala, the model identified positive or negative sentiment with 97.12% accuracy and classified reviews into ten product categories with 85.09% accuracy.
])
#entry([*A Survey of Generative Adversarial Network on Next Generation Network*], link(gan)[ResearchGate], body: [
  Co-authored a survey of generative adversarial networks for prediction and classification in 4G, 5G and 6G networks. Compared the metrics used to predict quality of service across generations.
])
#entry([*Deep Face Identification Using Incomplete Facial Data*], link(paper)[Paper record], body: [
  Tested how well VGG-Face features support recognition from partial, rotated and zoomed images. Combining facial regions improved recognition compared with using one region at a time. International Congress of Science and Engineering, Japan. Title translated from Persian.
])

= Experience
#entry([*AI Track Judge* · Quera Technology Olympics], [1405 SH])
#entry([*AI Consultant* · Deep Nex], [1402–1403 SH / approx. 2023–2025])
#entry([*SOC Engineer* · Arka, Security Operations Center], [1401 SH / approx. 2022–2023])
#v(12pt)
#text(size: 8.5pt, fill: muted)[SH denotes Solar Hijri calendar years. Gregorian dates are approximate.]

= Recognition & media
#entry([*First place, IRAN CTF* · National cybersecurity competition, 1402 SH], link(isca)[ISCA News])
#entry([*Second place, Khwarizmi Youth Festival* · Provincial competition, 1396 SH], link(pana)[PANA])
#entry([*Cybersecurity and information protection* · Interview], link(ana)[ANA News Agency])
#entry([*Generative AI* · Shab-haye Alvand interview, 28 Nov 2023], link(alvand)[Hamadan TV])

= Education & skills
*B.Sc. in Computer Engineering* · Software Engineering concentration · In progress \
Islamic Azad University, Hamadan · Continuous undergraduate program
#v(12pt)
*Tools* · Python, Rust, Linux, containers
#v(12pt)
*Focus* · Machine learning, security operations, quantitative finance

= Selected software
#block[
  #set text(size: 10pt)
  #grid(columns: (auto, 1fr), column-gutter: 13pt, row-gutter: 10pt,
    link(archive)[*ChatArchive*],
    [Built a browser extension for reviewing, redacting and exporting AI chats locally.],
    link(windscribe)[*Windscribe PR \#8*],
    [Proposed a fix for redundant Redux broadcasts. In an isolated Vivaldi test with 1,000 tabs, three updates opened 3,000 message channels before the patch and zero after.],
    link(life)[*Life Observatory*],
    [Turned GitHub activity into an interactive #link(lab)[simulation of Conway’s Game of Life].],
  )
]
