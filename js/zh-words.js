/**
 * Chinese as a learning language, editorial draft (2026-10-18).
 * Levels follow the same CEFR-referenced practice groups as js/cefr-words.js and roughly track HSK 1–2 (A1),
 * 3 (A2), 4 (B1), 5 (B2), 6 (C1) and 7–9 (C2). They are not an official HSK or CEFR word list.
 * Each entry carries Hanyu Pinyin and one short gloss per native language: English, Spanish, German, French.
 * See docs/多语言词库说明.md for scope and limitations.
 */
import { frequencyEntries } from './cefr-words.js';

export const CHINESE = { id: 'zh', label: '中文', locale: 'zh-CN' };
export const GLOSS_LANGUAGES = ['en', 'es', 'de', 'fr'];

// Eight nouns, eight verbs and eight adjectives per level, as in the other CEFR banks.
// Format: 汉字|pinyin|English|Español|Deutsch|Français
const DATA = {
  A1: {
    noun: `苹果|píngguǒ|apple|manzana|Apfel|pomme
水|shuǐ|water|agua|Wasser|eau
家|jiā|home|casa|Zuhause|maison
书|shū|book|libro|Buch|livre
妈妈|māma|mother|madre|Mutter|mère
学校|xuéxiào|school|escuela|Schule|école
米饭|mǐfàn|rice|arroz|Reis|riz
狗|gǒu|dog|perro|Hund|chien`,
    verb: `吃|chī|eat|comer|essen|manger
喝|hē|drink|beber|trinken|boire
睡觉|shuìjiào|sleep|dormir|schlafen|dormir
看|kàn|look|mirar|schauen|regarder
写|xiě|write|escribir|schreiben|écrire
走|zǒu|walk|caminar|gehen|marcher
买|mǎi|buy|comprar|kaufen|acheter
开|kāi|open|abrir|öffnen|ouvrir`,
    adjective: `大|dà|big|grande|groß|grand
小|xiǎo|small|pequeño|klein|petit
热|rè|hot|caliente|heiß|chaud
冷|lěng|cold|frío|kalt|froid
新|xīn|new|nuevo|neu|nouveau
旧|jiù|old|viejo|alt|vieux
高兴|gāoxìng|happy|feliz|froh|heureux
红|hóng|red|rojo|rot|rouge`,
  },
  A2: {
    noun: `天气|tiānqì|weather|tiempo|Wetter|météo
票|piào|ticket|billete|Fahrkarte|billet
邻居|línjū|neighbor|vecino|Nachbar|voisin
医院|yīyuàn|hospital|hospital|Krankenhaus|hôpital
厨房|chúfáng|kitchen|cocina|Küche|cuisine
假期|jiàqī|holiday|vacaciones|Urlaub|vacances
地图|dìtú|map|mapa|Landkarte|carte
礼物|lǐwù|gift|regalo|Geschenk|cadeau`,
    verb: `邀请|yāoqǐng|invite|invitar|einladen|inviter
借|jiè|borrow|pedir prestado|leihen|emprunter
修|xiū|repair|reparar|reparieren|réparer
旅游|lǚyóu|travel|viajar|reisen|voyager
选择|xuǎnzé|choose|elegir|wählen|choisir
忘记|wàngjì|forget|olvidar|vergessen|oublier
到达|dàodá|arrive|llegar|ankommen|arriver
准备|zhǔnbèi|prepare|preparar|vorbereiten|préparer`,
    adjective: `舒服|shūfu|comfortable|cómodo|bequem|confortable
贵|guì|expensive|caro|teuer|cher
便宜|piányi|cheap|barato|billig|bon marché
忙|máng|busy|ocupado|beschäftigt|occupé
健康|jiànkāng|healthy|sano|gesund|sain
安静|ānjìng|quiet|tranquilo|ruhig|calme
危险|wēixiǎn|dangerous|peligroso|gefährlich|dangereux
干净|gānjìng|clean|limpio|sauber|propre`,
  },
  B1: {
    noun: `观点|guāndiǎn|viewpoint|punto de vista|Standpunkt|point de vue
经验|jīngyàn|experience|experiencia|Erfahrung|expérience
优点|yōudiǎn|advantage|ventaja|Vorteil|avantage
环境|huánjìng|environment|medio ambiente|Umwelt|environnement
关系|guānxì|relationship|relación|Beziehung|relation
目的|mùdì|purpose|propósito|Zweck|but
知识|zhīshi|knowledge|conocimiento|Wissen|connaissance
习惯|xíguàn|habit|costumbre|Gewohnheit|habitude`,
    verb: `提高|tígāo|improve|mejorar|verbessern|améliorer
建议|jiànyì|suggest|sugerir|vorschlagen|suggérer
解释|jiěshì|explain|explicar|erklären|expliquer
管理|guǎnlǐ|manage|gestionar|verwalten|gérer
避免|bìmiǎn|avoid|evitar|vermeiden|éviter
鼓励|gǔlì|encourage|animar|ermutigen|encourager
比较|bǐjiào|compare|comparar|vergleichen|comparer
抱怨|bàoyuàn|complain|quejarse|sich beschweren|se plaindre`,
    adjective: `自信|zìxìn|confident|seguro de sí|selbstbewusst|sûr de soi
可靠|kěkào|reliable|fiable|zuverlässig|fiable
耐心|nàixīn|patient|paciente|geduldig|patient
普通|pǔtōng|ordinary|común|gewöhnlich|ordinaire
成功|chénggōng|successful|exitoso|erfolgreich|réussi
负责|fùzé|responsible|responsable|verantwortlich|responsable
必要|bìyào|necessary|necesario|notwendig|nécessaire
严重|yánzhòng|serious|grave|ernst|grave`,
  },
  B2: {
    noun: `后果|hòuguǒ|consequence|consecuencia|Folge|conséquence
证据|zhèngjù|evidence|prueba|Beweis|preuve
方法|fāngfǎ|method|método|Methode|méthode
意识|yìshí|awareness|conciencia|Bewusstsein|conscience
承诺|chéngnuò|commitment|compromiso|Zusage|engagement
资源|zīyuán|resource|recurso|Ressource|ressource
假设|jiǎshè|assumption|suposición|Annahme|hypothèse
短缺|duǎnquē|shortage|escasez|Mangel|pénurie`,
    verb: `评价|píngjià|evaluate|evaluar|bewerten|évaluer
谈判|tánpàn|negotiate|negociar|verhandeln|négocier
实施|shíshī|implement|implementar|umsetzen|mettre en œuvre
承认|chéngrèn|admit|admitir|zugeben|admettre
克服|kèfú|overcome|superar|überwinden|surmonter
维持|wéichí|maintain|mantener|aufrechterhalten|maintenir
适应|shìyìng|adapt|adaptarse|sich anpassen|s'adapter
促进|cùjìn|promote|fomentar|fördern|favoriser`,
    adjective: `可持续|kě chíxù|sustainable|sostenible|nachhaltig|durable
有争议|yǒu zhēngyì|controversial|polémico|umstritten|controversé
重大|zhòngdà|major|importante|bedeutend|majeur
一致|yízhì|consistent|coherente|einheitlich|cohérent
高效|gāoxiào|efficient|eficiente|effizient|efficace
灵活|línghuó|flexible|flexible|flexibel|souple
相关|xiāngguān|relevant|pertinente|relevant|pertinent
全面|quánmiàn|comprehensive|integral|umfassend|complet`,
  },
  C1: {
    noun: `含义|hányì|implication|implicación|Tragweite|implication
歧义|qíyì|ambiguity|ambigüedad|Mehrdeutigkeit|ambiguïté
共识|gòngshí|consensus|consenso|Konsens|consensus
局限|júxiàn|limitation|limitación|Einschränkung|limite
差距|chājù|gap|brecha|Kluft|écart
信誉|xìnyù|reputation|reputación|Ansehen|réputation
依据|yījù|basis|fundamento|Grundlage|fondement
魅力|mèilì|charm|encanto|Charme|charme`,
    verb: `削弱|xuēruò|weaken|debilitar|schwächen|affaiblir
证实|zhèngshí|confirm|confirmar|bestätigen|confirmer
调和|tiáohé|reconcile|conciliar|versöhnen|concilier
阐述|chǎnshù|expound|exponer|darlegen|exposer
审查|shěnchá|scrutinize|examinar|prüfen|examiner
缓解|huǎnjiě|relieve|aliviar|lindern|soulager
巩固|gǒnggù|consolidate|consolidar|festigen|consolider
预料|yùliào|anticipate|prever|vorhersehen|prévoir`,
    adjective: `含蓄|hánxù|reserved|reservado|zurückhaltend|réservé
合理|hélǐ|reasonable|razonable|vernünftig|raisonnable
武断|wǔduàn|arbitrary|arbitrario|willkürlich|arbitraire
固有|gùyǒu|inherent|inherente|inhärent|inhérent
有害|yǒuhài|harmful|perjudicial|schädlich|nuisible
令人信服|lìng rén xìnfú|convincing|convincente|überzeugend|convaincant
微不足道|wēi bù zú dào|trivial|insignificante|unbedeutend|insignifiant
敏锐|mǐnruì|perceptive|agudo|scharfsinnig|perspicace`,
  },
  C2: {
    noun: `分寸|fēncun|sense of propriety|mesura|Taktgefühl|tact
困境|kùnjìng|predicament|aprieto|Notlage|impasse
谬论|miùlùn|fallacy|falacia|Trugschluss|sophisme
洞察力|dòngchálì|insight|perspicacia|Einsicht|clairvoyance
韧性|rènxìng|resilience|resiliencia|Widerstandskraft|résilience
隔阂|géhé|estrangement|distanciamiento|Entfremdung|éloignement
底蕴|dǐyùn|depth|trasfondo|Tiefgang|profondeur
端倪|duānní|first sign|indicio|Anzeichen|indice`,
    verb: `佐证|zuǒzhèng|corroborate|corroborar|untermauern|corroborer
阐明|chǎnmíng|clarify|esclarecer|klarstellen|élucider
歪曲|wāiqū|distort|tergiversar|verzerren|déformer
规避|guībì|evade|eludir|umgehen|éluder
加剧|jiājù|exacerbate|agravar|verschärfen|aggraver
驳斥|bóchì|refute|refutar|widerlegen|réfuter
体现|tǐxiàn|embody|encarnar|verkörpern|incarner
权衡|quánhéng|weigh up|sopesar|abwägen|peser`,
    adjective: `模棱两可|móléng liǎngkě|equivocal|ambiguo|zweideutig|équivoque
隐晦|yǐnhuì|obscure|oscuro|verschleiert|obscur
无懈可击|wú xiè kě jī|flawless|impecable|makellos|irréprochable
雷厉风行|léi lì fēng xíng|swift and decisive|expeditivo|tatkräftig|expéditif
错综复杂|cuòzōng fùzá|intricate|intrincado|verworren|inextricable
高瞻远瞩|gāo zhān yuǎn zhǔ|farsighted|previsor|weitblickend|clairvoyant
居心叵测|jūxīn pǒcè|sinister|malintencionado|hinterhältig|malveillant
不言而喻|bù yán ér yù|self-evident|evidente|selbstverständlich|évident`,
  },
};

/** Entries carry no `meaning`: it depends on the player's native language (see glossedBank in words.js). */
export const CHINESE_BANKS = Object.entries(DATA).map(([level, parts]) => ({
  id: `zh-${level}`,
  language: 'zh',
  level,
  label: `中文 ${level}`,
  description: 'CEFR 参照 · 词频分级 · 开放词典释义',
  words: Object.entries(parts).flatMap(([partOfSpeech, lines]) => lines.split('\n').map((line) => {
    const [word, pinyin, ...glosses] = line.split('|').map((value) => value.trim());
    return { word, pinyin, partOfSpeech, language: 'zh', level, meanings: Object.fromEntries(GLOSS_LANGUAGES.map((id, index) => [id, glosses[index]])) };
  })).concat(frequencyEntries('zh', level).map(({ meaning, ...entry }) => entry)),
}));
