/**
 * CEFR-referenced vocabulary practice, editorial draft (2026-09-30).
 * These are original short Chinese glosses (plus English and Spanish ones, 2026-10-18), not an official graded word list.
 * Level labels describe practice groups, not certification or a learner score.
 * See docs/多语言词库说明.md for scope, limitations and framework sources.
 */
import { FREQUENCY_FIELDS, FREQUENCY_WORDS } from './frequency-words.js';

export const LANGUAGES = [
  { id: 'en', label: '英语', locale: 'en-US' },
  { id: 'de', label: '德语', locale: 'de-DE' },
  { id: 'es', label: '西班牙语', locale: 'es-ES' },
  { id: 'fr', label: '法语', locale: 'fr-FR' },
];

export const CEFR_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

// Each group contains eight nouns, eight verbs and eight adjectives. Keeping
// these categories balanced gives multi-door questions enough distractors.
// A single explicit sense is selected per word; this is not a full dictionary.
const DATA = {
  en: {
    A1: {
      noun: 'apple|苹果;water|水;house|房子;book|书;mother|母亲;school|学校;bread|面包;dog|狗',
      verb: 'eat|吃;drink|喝;sleep|睡觉;read|阅读;write|书写;walk|步行;buy|购买;open|打开',
      adjective: 'big|大的;small|小的;hot|热的;cold|冷的;new|新的;old|旧的;happy|开心的;red|红色的',
    },
    A2: {
      noun: 'journey|旅程;ticket|车票;weather|天气;neighbor|邻居;appointment|预约;medicine|药物;kitchen|厨房;holiday|假期',
      verb: 'invite|邀请;borrow|借入;repair|修理;travel|旅行;choose|选择;forget|忘记;arrive|到达;prepare|准备',
      adjective: 'comfortable|舒适的;expensive|昂贵的;cheap|便宜的;friendly|友好的;busy|忙碌的;healthy|健康的;noisy|吵闹的;dangerous|危险的',
    },
    B1: {
      noun: 'opinion|观点;experience|经历;advantage|优势;environment|环境;relationship|关系;purpose|目的;knowledge|知识;behavior|行为',
      verb: 'improve|改善;suggest|建议;explain|解释;manage|管理;avoid|避免;encourage|鼓励;compare|比较;complain|抱怨',
      adjective: 'confident|自信的;reliable|可靠的;patient|耐心的;ordinary|普通的;successful|成功的;responsible|负责的;available|可获得的;necessary|必要的',
    },
    B2: {
      noun: 'consequence|后果;evidence|证据;approach|方法;awareness|意识;commitment|承诺;inequality|不平等;assumption|假设;shortage|短缺',
      verb: 'evaluate|评估;negotiate|谈判;justify|论证正当性;implement|实施;acknowledge|承认;overcome|克服;maintain|维持;adapt|适应',
      adjective: 'sustainable|可持续的;controversial|有争议的;significant|重大的;consistent|一致的;efficient|高效的;flexible|灵活的;relevant|相关的;comprehensive|全面的',
    },
    C1: {
      noun: 'implication|潜在影响;ambiguity|歧义;consensus|共识;constraint|制约因素;disparity|差距;credibility|可信度;rationale|基本依据;accountability|问责责任',
      verb: 'undermine|削弱;substantiate|用证据证实;reconcile|调和;articulate|清晰表达;scrutinize|仔细审查;mitigate|减轻;consolidate|巩固;anticipate|预料',
      adjective: 'implicit|含蓄的;plausible|貌似可信的;arbitrary|任意的;inherent|固有的;coherent|连贯的;detrimental|有害的;compelling|有说服力的;negligible|微不足道的',
    },
    C2: {
      noun: 'nuance|细微差别;conundrum|难解的问题;equivocation|含糊其辞;fallacy|谬误;quandary|两难处境;repercussion|连带后果;acumen|敏锐判断力;tenacity|坚韧',
      verb: 'corroborate|佐证;elucidate|阐明;obfuscate|故意混淆;circumvent|绕过限制;exacerbate|使恶化;repudiate|断然否认;epitomize|成为典型;juxtapose|并置比较',
      adjective: 'equivocal|模棱两可的;insidious|暗中有害的;ostensible|表面上的;incontrovertible|无可辩驳的;perfunctory|敷衍的;intractable|难以解决的;prescient|有先见之明的;disingenuous|不坦诚的',
    },
  },
  de: {
    A1: {
      noun: 'Apfel|苹果;Wasser|水;Haus|房子;Buch|书;Mutter|母亲;Schule|学校;Brot|面包;Hund|狗',
      verb: 'essen|吃;trinken|喝;schlafen|睡觉;lesen|阅读;schreiben|书写;gehen|走;kaufen|购买;öffnen|打开',
      adjective: 'groß|大的;klein|小的;heiß|热的;kalt|冷的;neu|新的;alt|旧的;gut|好的;rot|红色的',
    },
    A2: {
      noun: 'Reise|旅行;Fahrkarte|车票;Wetter|天气;Nachbar|邻居;Termin|预约;Medikament|药物;Küche|厨房;Urlaub|假期',
      verb: 'einladen|邀请;ausleihen|借入;reparieren|修理;besuchen|拜访;wählen|选择;vergessen|忘记;ankommen|到达;vorbereiten|准备',
      adjective: 'bequem|舒适的;teuer|昂贵的;billig|便宜的;freundlich|友好的;beschäftigt|忙碌的;gesund|健康的;laut|吵闹的;gefährlich|危险的',
    },
    B1: {
      noun: 'Meinung|观点;Erfahrung|经验;Vorteil|优势;Umwelt|环境;Beziehung|关系;Zweck|目的;Kenntnis|知识;Verhalten|行为',
      verb: 'verbessern|改善;vorschlagen|建议;erklären|解释;verwalten|管理;vermeiden|避免;ermutigen|鼓励;vergleichen|比较;sich beschweren|抱怨',
      adjective: 'selbstbewusst|自信的;zuverlässig|可靠的;geduldig|耐心的;gewöhnlich|普通的;erfolgreich|成功的;verantwortlich|负责的;verfügbar|可获得的;notwendig|必要的',
    },
    B2: {
      noun: 'Folge|后果;Beweis|证据;Ansatz|方法;Bewusstsein|意识;Verpflichtung|义务;Ungleichheit|不平等;Annahme|假设;Mangel|短缺',
      verb: 'bewerten|评估;verhandeln|谈判;rechtfertigen|论证正当性;umsetzen|实施;anerkennen|承认;überwinden|克服;aufrechterhalten|维持;sich anpassen|适应',
      adjective: 'nachhaltig|可持续的;umstritten|有争议的;bedeutsam|重大的;einheitlich|统一的;effizient|高效的;flexibel|灵活的;relevant|相关的;umfassend|全面的',
    },
    C1: {
      noun: 'Auswirkung|影响;Mehrdeutigkeit|歧义;Konsens|共识;Einschränkung|限制;Diskrepanz|差异;Glaubwürdigkeit|可信度;Begründung|论据;Rechenschaftspflicht|问责责任',
      verb: 'untergraben|削弱;untermauern|用论据支持;vereinbaren|使相容;artikulieren|清晰表达;hinterfragen|质疑;abmildern|减轻;festigen|巩固;vorwegnehmen|提前说出',
      adjective: 'implizit|隐含的;plausibel|貌似可信的;willkürlich|任意的;inhärent|固有的;schlüssig|合乎逻辑的;nachteilig|不利的;überzeugend|有说服力的;vernachlässigbar|可忽略的',
    },
    C2: {
      noun: 'Nuance|细微差别;Zwickmühle|两难处境;Trugschluss|谬误;Tragweite|影响范围;Scharfsinn|敏锐洞察力;Beharrlichkeit|坚持不懈;Zwiespalt|内心矛盾;Feinsinn|细腻鉴赏力',
      verb: 'erhärten|进一步证实;aufschlüsseln|逐项解析;verschleiern|掩饰;umgehen|绕过限制;verschärfen|使加剧;entkräften|驳倒;verkörpern|具体体现;abwägen|权衡',
      adjective: 'zweideutig|模棱两可的;heimtückisch|阴险的;vordergründig|表面上的;unwiderlegbar|无可辩驳的;halbherzig|敷衍的;verfahren|陷入僵局的;weitsichtig|有远见的;unaufrichtig|不坦诚的',
    },
  },
  es: {
    A1: {
      noun: 'manzana|苹果;agua|水;casa|房子;libro|书;madre|母亲;escuela|学校;pan|面包;perro|狗',
      verb: 'comer|吃;beber|喝;dormir|睡觉;leer|阅读;escribir|书写;caminar|步行;comprar|购买;abrir|打开',
      adjective: 'grande|大的;pequeño|小的;caliente|热的;frío|冷的;nuevo|新的;viejo|旧的;feliz|开心的;rojo|红色的',
    },
    A2: {
      noun: 'viaje|旅程;billete|车票;vecino|邻居;cita|预约;medicamento|药物;cocina|厨房;vacaciones|假期;lluvia|雨',
      verb: 'invitar|邀请;alquilar|租用;reparar|修理;visitar|拜访;elegir|选择;olvidar|忘记;llegar|到达;preparar|准备',
      adjective: 'cómodo|舒适的;caro|昂贵的;barato|便宜的;amable|友好的;ocupado|忙碌的;sano|健康的;ruidoso|吵闹的;peligroso|危险的',
    },
    B1: {
      noun: 'opinión|观点;experiencia|经验;ventaja|优势;entorno|周围环境;relación|关系;propósito|目的;conocimiento|知识;comportamiento|行为',
      verb: 'mejorar|改善;sugerir|建议;explicar|解释;gestionar|管理;evitar|避免;animar|鼓励;comparar|比较;quejarse|抱怨',
      adjective: 'seguro|确信的;fiable|可靠的;paciente|耐心的;habitual|惯常的;exitoso|成功的;responsable|负责的;disponible|可获得的;necesario|必要的',
    },
    B2: {
      noun: 'consecuencia|后果;prueba|证据;enfoque|方法;conciencia|意识;compromiso|承诺;desigualdad|不平等;suposición|假设;escasez|短缺',
      verb: 'evaluar|评估;negociar|谈判;justificar|论证正当性;implementar|实施;reconocer|承认;superar|克服;mantener|维持;adaptarse|适应',
      adjective: 'sostenible|可持续的;polémico|有争议的;significativo|重大的;coherente|连贯的;eficiente|高效的;flexible|灵活的;pertinente|切题的;exhaustivo|详尽的',
    },
    C1: {
      noun: 'repercusión|连带影响;ambigüedad|歧义;consenso|共识;restricción|限制;disparidad|差距;credibilidad|可信度;fundamento|依据;rendición de cuentas|问责',
      verb: 'socavar|削弱;fundamentar|提供依据;conciliar|调和;articular|清晰表达;cuestionar|质疑;mitigar|减轻;consolidar|巩固;anticipar|预料',
      adjective: 'implícito|隐含的;plausible|貌似可信的;arbitrario|任意的;inherente|固有的;congruente|相符的;perjudicial|有害的;convincente|有说服力的;insignificante|微不足道的',
    },
    C2: {
      noun: 'matiz|细微差别;disyuntiva|两难选择;falacia|谬误;subterfugio|推诿借口;perspicacia|敏锐洞察力;tenacidad|坚韧;resquemor|怨恨;trasfondo|深层背景',
      verb: 'corroborar|佐证;dilucidar|阐明;tergiversar|歪曲;eludir|规避;exacerbar|使恶化;refutar|驳倒;encarnar|具体体现;sopesar|权衡',
      adjective: 'equívoco|模棱两可的;insidioso|暗中有害的;ostensible|明显的;irrefutable|无可辩驳的;expeditivo|果断高效的;inextricable|难以理清的;previsor|有先见之明的;solapado|暗藏用心的',
    },
  },
  fr: {
    A1: {
      noun: 'pomme|苹果;eau|水;maison|房子;livre|书;mère|母亲;école|学校;pain|面包;chien|狗',
      verb: 'manger|吃;boire|喝;dormir|睡觉;lire|阅读;écrire|书写;marcher|步行;acheter|购买;ouvrir|打开',
      adjective: 'grand|大的;petit|小的;chaud|热的;froid|冷的;nouveau|新的;vieux|旧的;heureux|开心的;rouge|红色的',
    },
    A2: {
      noun: 'voyage|旅程;billet|车票;voisin|邻居;rendez-vous|预约;médicament|药物;cuisine|厨房;vacances|假期;pluie|雨',
      verb: 'inviter|邀请;louer|租用;réparer|修理;visiter|参观;choisir|选择;oublier|忘记;arriver|到达;préparer|准备',
      adjective: 'confortable|舒适的;cher|昂贵的;bon marché|便宜的;aimable|友好的;occupé|忙碌的;sain|健康的;bruyant|吵闹的;dangereux|危险的',
    },
    B1: {
      noun: 'avis|观点;expérience|经验;avantage|优势;environnement|环境;relation|关系;but|目的;connaissance|知识;comportement|行为',
      verb: 'améliorer|改善;proposer|建议;expliquer|解释;gérer|管理;éviter|避免;encourager|鼓励;comparer|比较;se plaindre|抱怨',
      adjective: 'confiant|自信的;fiable|可靠的;patient|耐心的;habituel|惯常的;réussi|成功的;responsable|负责的;disponible|可获得的;nécessaire|必要的',
    },
    B2: {
      noun: 'conséquence|后果;preuve|证据;approche|方法;conscience|意识;engagement|承诺;inégalité|不平等;hypothèse|假设;pénurie|短缺',
      verb: 'évaluer|评估;négocier|谈判;justifier|论证正当性;mettre en œuvre|实施;reconnaître|承认;surmonter|克服;maintenir|维持;s’adapter|适应',
      adjective: 'durable|可持续的;controversé|有争议的;significatif|重大的;cohérent|连贯的;efficace|有效的;flexible|灵活的;pertinent|切题的;exhaustif|详尽的',
    },
    C1: {
      noun: 'répercussion|连带影响;ambiguïté|歧义;consensus|共识;contrainte|制约因素;disparité|差距;crédibilité|可信度;fondement|依据;redevabilité|问责责任',
      verb: 'saper|削弱;étayer|用论据支持;concilier|调和;expliciter|明确说明;remettre en question|质疑;atténuer|减轻;consolider|巩固;anticiper|预料',
      adjective: 'implicite|隐含的;plausible|貌似可信的;arbitraire|任意的;inhérent|固有的;nuancé|有细微区分的;préjudiciable|有害的;convaincant|有说服力的;négligeable|微不足道的',
    },
    C2: {
      noun: 'nuance|细微差别;dilemme|两难处境;sophisme|诡辩;subterfuge|推诿伎俩;perspicacité|敏锐洞察力;ténacité|坚韧;rancœur|怨恨;sous-entendu|言外之意',
      verb: 'corroborer|佐证;élucider|阐明;travestir|歪曲;contourner|绕过限制;exacerber|使恶化;réfuter|驳倒;incarner|具体体现;pondérer|加权衡量',
      adjective: 'équivoque|模棱两可的;insidieux|暗中有害的;ostensible|明显的;irréfutable|无可辩驳的;désinvolte|漫不经心的;inextricable|难以理清的;clairvoyant|有远见的;fallacieux|欺骗性的',
    },
  },
};

// English and Spanish glosses so English and Spanish speakers can study the other banks; the bank's own language stays empty.
// Format: word|English|Español, in the same order as DATA (nouns, verbs, adjectives). Unique within each group per language.
const GLOSSES = {
  en: {
    A1: `apple||manzana;water||agua;house||casa;book||libro;mother||madre;school||escuela;bread||pan;dog||perro
eat||comer;drink||beber;sleep||dormir;read||leer;write||escribir;walk||caminar;buy||comprar;open||abrir
big||grande;small||pequeño;hot||caliente;cold||frío;new||nuevo;old||viejo;happy||feliz;red||rojo`,
    A2: `journey||viaje;ticket||billete;weather||clima;neighbor||vecino;appointment||cita;medicine||medicina;kitchen||cocina;holiday||vacaciones
invite||invitar;borrow||pedir prestado;repair||reparar;travel||viajar;choose||elegir;forget||olvidar;arrive||llegar;prepare||preparar
comfortable||cómodo;expensive||caro;cheap||barato;friendly||amable;busy||ocupado;healthy||sano;noisy||ruidoso;dangerous||peligroso`,
    B1: `opinion||opinión;experience||experiencia;advantage||ventaja;environment||medio ambiente;relationship||relación;purpose||propósito;knowledge||conocimiento;behavior||comportamiento
improve||mejorar;suggest||sugerir;explain||explicar;manage||gestionar;avoid||evitar;encourage||animar;compare||comparar;complain||quejarse
confident||seguro de sí;reliable||fiable;patient||paciente;ordinary||corriente;successful||exitoso;responsible||responsable;available||disponible;necessary||necesario`,
    B2: `consequence||consecuencia;evidence||prueba;approach||enfoque;awareness||conciencia;commitment||compromiso;inequality||desigualdad;assumption||suposición;shortage||escasez
evaluate||evaluar;negotiate||negociar;justify||justificar;implement||implementar;acknowledge||reconocer;overcome||superar;maintain||mantener;adapt||adaptarse
sustainable||sostenible;controversial||polémico;significant||significativo;consistent||coherente;efficient||eficiente;flexible||flexible;relevant||pertinente;comprehensive||exhaustivo`,
    C1: `implication||implicación;ambiguity||ambigüedad;consensus||consenso;constraint||restricción;disparity||disparidad;credibility||credibilidad;rationale||fundamento;accountability||rendición de cuentas
undermine||socavar;substantiate||fundamentar;reconcile||conciliar;articulate||articular;scrutinize||escudriñar;mitigate||mitigar;consolidate||consolidar;anticipate||anticipar
implicit||implícito;plausible||verosímil;arbitrary||arbitrario;inherent||inherente;coherent||coherente;detrimental||perjudicial;compelling||convincente;negligible||insignificante`,
    C2: `nuance||matiz;conundrum||enigma;equivocation||evasiva;fallacy||falacia;quandary||dilema;repercussion||repercusión;acumen||perspicacia;tenacity||tenacidad
corroborate||corroborar;elucidate||dilucidar;obfuscate||ofuscar;circumvent||eludir;exacerbate||exacerbar;repudiate||repudiar;epitomize||personificar;juxtapose||yuxtaponer
equivocal||equívoco;insidious||insidioso;ostensible||aparente;incontrovertible||irrefutable;perfunctory||superficial;intractable||insoluble;prescient||clarividente;disingenuous||falso`,
  },
  de: {
    A1: `Apfel|apple|manzana;Wasser|water|agua;Haus|house|casa;Buch|book|libro;Mutter|mother|madre;Schule|school|escuela;Brot|bread|pan;Hund|dog|perro
essen|eat|comer;trinken|drink|beber;schlafen|sleep|dormir;lesen|read|leer;schreiben|write|escribir;gehen|go|ir;kaufen|buy|comprar;öffnen|open|abrir
groß|big|grande;klein|small|pequeño;heiß|hot|caliente;kalt|cold|frío;neu|new|nuevo;alt|old|viejo;gut|good|bueno;rot|red|rojo`,
    A2: `Reise|trip|viaje;Fahrkarte|ticket|billete;Wetter|weather|clima;Nachbar|neighbor|vecino;Termin|appointment|cita;Medikament|medicine|medicamento;Küche|kitchen|cocina;Urlaub|vacation|vacaciones
einladen|invite|invitar;ausleihen|borrow|pedir prestado;reparieren|repair|reparar;besuchen|visit|visitar;wählen|choose|elegir;vergessen|forget|olvidar;ankommen|arrive|llegar;vorbereiten|prepare|preparar
bequem|comfortable|cómodo;teuer|expensive|caro;billig|cheap|barato;freundlich|friendly|amable;beschäftigt|busy|ocupado;gesund|healthy|sano;laut|noisy|ruidoso;gefährlich|dangerous|peligroso`,
    B1: `Meinung|opinion|opinión;Erfahrung|experience|experiencia;Vorteil|advantage|ventaja;Umwelt|environment|medio ambiente;Beziehung|relationship|relación;Zweck|purpose|propósito;Kenntnis|knowledge|conocimiento;Verhalten|behavior|comportamiento
verbessern|improve|mejorar;vorschlagen|suggest|sugerir;erklären|explain|explicar;verwalten|manage|gestionar;vermeiden|avoid|evitar;ermutigen|encourage|animar;vergleichen|compare|comparar;sich beschweren|complain|quejarse
selbstbewusst|self-confident|seguro de sí;zuverlässig|reliable|fiable;geduldig|patient|paciente;gewöhnlich|ordinary|corriente;erfolgreich|successful|exitoso;verantwortlich|responsible|responsable;verfügbar|available|disponible;notwendig|necessary|necesario`,
    B2: `Folge|consequence|consecuencia;Beweis|proof|prueba;Ansatz|approach|enfoque;Bewusstsein|awareness|conciencia;Verpflichtung|obligation|obligación;Ungleichheit|inequality|desigualdad;Annahme|assumption|suposición;Mangel|shortage|escasez
bewerten|evaluate|evaluar;verhandeln|negotiate|negociar;rechtfertigen|justify|justificar;umsetzen|implement|implementar;anerkennen|acknowledge|reconocer;überwinden|overcome|superar;aufrechterhalten|maintain|mantener;sich anpassen|adapt|adaptarse
nachhaltig|sustainable|sostenible;umstritten|controversial|polémico;bedeutsam|significant|significativo;einheitlich|uniform|uniforme;effizient|efficient|eficiente;flexibel|flexible|flexible;relevant|relevant|pertinente;umfassend|comprehensive|exhaustivo`,
    C1: `Auswirkung|impact|impacto;Mehrdeutigkeit|ambiguity|ambigüedad;Konsens|consensus|consenso;Einschränkung|restriction|restricción;Diskrepanz|discrepancy|discrepancia;Glaubwürdigkeit|credibility|credibilidad;Begründung|justification|justificación;Rechenschaftspflicht|accountability|rendición de cuentas
untergraben|undermine|socavar;untermauern|back up|respaldar;vereinbaren|reconcile|conciliar;artikulieren|articulate|articular;hinterfragen|question|cuestionar;abmildern|mitigate|mitigar;festigen|consolidate|consolidar;vorwegnehmen|anticipate|anticipar
implizit|implicit|implícito;plausibel|plausible|verosímil;willkürlich|arbitrary|arbitrario;inhärent|inherent|inherente;schlüssig|conclusive|concluyente;nachteilig|disadvantageous|desfavorable;überzeugend|convincing|convincente;vernachlässigbar|negligible|insignificante`,
    C2: `Nuance|nuance|matiz;Zwickmühle|dilemma|dilema;Trugschluss|fallacy|falacia;Tragweite|scope|alcance;Scharfsinn|acumen|perspicacia;Beharrlichkeit|perseverance|perseverancia;Zwiespalt|inner conflict|conflicto interno;Feinsinn|refinement|sensibilidad
erhärten|corroborate|corroborar;aufschlüsseln|break down|desglosar;verschleiern|conceal|encubrir;umgehen|circumvent|eludir;verschärfen|exacerbate|agravar;entkräften|refute|refutar;verkörpern|embody|encarnar;abwägen|weigh up|sopesar
zweideutig|equivocal|equívoco;heimtückisch|insidious|insidioso;vordergründig|superficial|aparente;unwiderlegbar|irrefutable|irrefutable;halbherzig|half-hearted|desganado;verfahren|deadlocked|estancado;weitsichtig|farsighted|previsor;unaufrichtig|insincere|falso`,
  },
  es: {
    A1: `manzana|apple|;agua|water|;casa|house|;libro|book|;madre|mother|;escuela|school|;pan|bread|;perro|dog|
comer|eat|;beber|drink|;dormir|sleep|;leer|read|;escribir|write|;caminar|walk|;comprar|buy|;abrir|open|
grande|big|;pequeño|small|;caliente|hot|;frío|cold|;nuevo|new|;viejo|old|;feliz|happy|;rojo|red|`,
    A2: `viaje|journey|;billete|ticket|;vecino|neighbor|;cita|appointment|;medicamento|medicine|;cocina|kitchen|;vacaciones|holidays|;lluvia|rain|
invitar|invite|;alquilar|rent|;reparar|repair|;visitar|visit|;elegir|choose|;olvidar|forget|;llegar|arrive|;preparar|prepare|
cómodo|comfortable|;caro|expensive|;barato|cheap|;amable|kind|;ocupado|busy|;sano|healthy|;ruidoso|noisy|;peligroso|dangerous|`,
    B1: `opinión|opinion|;experiencia|experience|;ventaja|advantage|;entorno|surroundings|;relación|relationship|;propósito|purpose|;conocimiento|knowledge|;comportamiento|behavior|
mejorar|improve|;sugerir|suggest|;explicar|explain|;gestionar|manage|;evitar|avoid|;animar|encourage|;comparar|compare|;quejarse|complain|
seguro|sure|;fiable|reliable|;paciente|patient|;habitual|usual|;exitoso|successful|;responsable|responsible|;disponible|available|;necesario|necessary|`,
    B2: `consecuencia|consequence|;prueba|evidence|;enfoque|approach|;conciencia|awareness|;compromiso|commitment|;desigualdad|inequality|;suposición|assumption|;escasez|shortage|
evaluar|evaluate|;negociar|negotiate|;justificar|justify|;implementar|implement|;reconocer|acknowledge|;superar|overcome|;mantener|maintain|;adaptarse|adapt|
sostenible|sustainable|;polémico|controversial|;significativo|significant|;coherente|coherent|;eficiente|efficient|;flexible|flexible|;pertinente|relevant|;exhaustivo|thorough|`,
    C1: `repercusión|repercussion|;ambigüedad|ambiguity|;consenso|consensus|;restricción|restriction|;disparidad|disparity|;credibilidad|credibility|;fundamento|basis|;rendición de cuentas|accountability|
socavar|undermine|;fundamentar|substantiate|;conciliar|reconcile|;articular|articulate|;cuestionar|question|;mitigar|mitigate|;consolidar|consolidate|;anticipar|anticipate|
implícito|implicit|;plausible|plausible|;arbitrario|arbitrary|;inherente|inherent|;congruente|congruent|;perjudicial|harmful|;convincente|convincing|;insignificante|negligible|`,
    C2: `matiz|nuance|;disyuntiva|dilemma|;falacia|fallacy|;subterfugio|subterfuge|;perspicacia|insight|;tenacidad|tenacity|;resquemor|resentment|;trasfondo|background|
corroborar|corroborate|;dilucidar|elucidate|;tergiversar|distort|;eludir|evade|;exacerbar|exacerbate|;refutar|refute|;encarnar|embody|;sopesar|weigh up|
equívoco|equivocal|;insidioso|insidious|;ostensible|obvious|;irrefutable|irrefutable|;expeditivo|swift|;inextricable|inextricable|;previsor|farsighted|;solapado|underhanded|`,
  },
  fr: {
    A1: `pomme|apple|manzana;eau|water|agua;maison|house|casa;livre|book|libro;mère|mother|madre;école|school|escuela;pain|bread|pan;chien|dog|perro
manger|eat|comer;boire|drink|beber;dormir|sleep|dormir;lire|read|leer;écrire|write|escribir;marcher|walk|caminar;acheter|buy|comprar;ouvrir|open|abrir
grand|big|grande;petit|small|pequeño;chaud|hot|caliente;froid|cold|frío;nouveau|new|nuevo;vieux|old|viejo;heureux|happy|feliz;rouge|red|rojo`,
    A2: `voyage|journey|viaje;billet|ticket|billete;voisin|neighbor|vecino;rendez-vous|appointment|cita;médicament|medicine|medicamento;cuisine|kitchen|cocina;vacances|holidays|vacaciones;pluie|rain|lluvia
inviter|invite|invitar;louer|rent|alquilar;réparer|repair|reparar;visiter|visit|visitar;choisir|choose|elegir;oublier|forget|olvidar;arriver|arrive|llegar;préparer|prepare|preparar
confortable|comfortable|cómodo;cher|expensive|caro;bon marché|cheap|barato;aimable|kind|amable;occupé|busy|ocupado;sain|healthy|sano;bruyant|noisy|ruidoso;dangereux|dangerous|peligroso`,
    B1: `avis|opinion|opinión;expérience|experience|experiencia;avantage|advantage|ventaja;environnement|environment|medio ambiente;relation|relationship|relación;but|goal|objetivo;connaissance|knowledge|conocimiento;comportement|behavior|comportamiento
améliorer|improve|mejorar;proposer|suggest|proponer;expliquer|explain|explicar;gérer|manage|gestionar;éviter|avoid|evitar;encourager|encourage|animar;comparer|compare|comparar;se plaindre|complain|quejarse
confiant|confident|confiado;fiable|reliable|fiable;patient|patient|paciente;habituel|usual|habitual;réussi|successful|logrado;responsable|responsible|responsable;disponible|available|disponible;nécessaire|necessary|necesario`,
    B2: `conséquence|consequence|consecuencia;preuve|evidence|prueba;approche|approach|enfoque;conscience|awareness|conciencia;engagement|commitment|compromiso;inégalité|inequality|desigualdad;hypothèse|hypothesis|hipótesis;pénurie|shortage|escasez
évaluer|evaluate|evaluar;négocier|negotiate|negociar;justifier|justify|justificar;mettre en œuvre|implement|implementar;reconnaître|acknowledge|reconocer;surmonter|overcome|superar;maintenir|maintain|mantener;s’adapter|adapt|adaptarse
durable|sustainable|sostenible;controversé|controversial|polémico;significatif|significant|significativo;cohérent|coherent|coherente;efficace|effective|eficaz;flexible|flexible|flexible;pertinent|relevant|pertinente;exhaustif|thorough|exhaustivo`,
    C1: `répercussion|repercussion|repercusión;ambiguïté|ambiguity|ambigüedad;consensus|consensus|consenso;contrainte|constraint|restricción;disparité|disparity|disparidad;crédibilité|credibility|credibilidad;fondement|basis|fundamento;redevabilité|accountability|rendición de cuentas
saper|undermine|socavar;étayer|support|respaldar;concilier|reconcile|conciliar;expliciter|spell out|explicitar;remettre en question|question|cuestionar;atténuer|mitigate|mitigar;consolider|consolidate|consolidar;anticiper|anticipate|anticipar
implicite|implicit|implícito;plausible|plausible|verosímil;arbitraire|arbitrary|arbitrario;inhérent|inherent|inherente;nuancé|nuanced|matizado;préjudiciable|harmful|perjudicial;convaincant|convincing|convincente;négligeable|negligible|insignificante`,
    C2: `nuance|nuance|matiz;dilemme|dilemma|dilema;sophisme|sophism|sofisma;subterfuge|subterfuge|subterfugio;perspicacité|insight|perspicacia;ténacité|tenacity|tenacidad;rancœur|resentment|rencor;sous-entendu|innuendo|insinuación
corroborer|corroborate|corroborar;élucider|elucidate|dilucidar;travestir|distort|tergiversar;contourner|circumvent|eludir;exacerber|exacerbate|exacerbar;réfuter|refute|refutar;incarner|embody|encarnar;pondérer|weigh|ponderar
équivoque|equivocal|equívoco;insidieux|insidious|insidioso;ostensible|conspicuous|ostensible;irréfutable|irrefutable|irrefutable;désinvolte|offhand|desenfadado;inextricable|inextricable|inextricable;clairvoyant|perceptive|clarividente;fallacieux|deceptive|falaz`,
  },
};

function glossesFor(language, level) {
  return GLOSSES[language][level].split(/[;\n]/).map((line) => {
    const [word, en, es] = line.split('|').map((value) => value.trim());
    return { word, meanings: Object.fromEntries([['en', en], ['es', es]].filter(([, gloss]) => gloss)) };
  });
}

const PARTS = { n: 'noun', v: 'verb', a: 'adjective', r: 'adverb' };

/** Frequency-graded words generated from open dictionaries (js/frequency-words.js), after the hand-written ones. */
export function frequencyEntries(language, level) {
  const fields = FREQUENCY_FIELDS[language];
  return (FREQUENCY_WORDS[language]?.[level] ?? '').split('\n').filter(Boolean).map((row) => {
    const values = Object.fromEntries(row.split('|').map((value, index) => [fields[index], value]));
    const meanings = Object.fromEntries(['zh', 'en', 'es', 'de', 'fr'].filter((id) => values[id]).map((id) => [id, values[id]]));
    return { word: values.word, ...(values.pinyin ? { pinyin: values.pinyin } : {}), meaning: values.zh, partOfSpeech: PARTS[values.pos], language, level, meanings, generated: true };
  });
}

/** `meaning` stays the Chinese gloss; `meanings` holds every native-language gloss (see banksFor in words.js). */
export const CEFR_BANKS = LANGUAGES.flatMap(({ id: language, label }) =>
  CEFR_LEVELS.map(level => {
    const glosses = glossesFor(language, level);
    return {
      id: `${language}-${level}`,
      language,
      level,
      label: `${label} ${level}`,
      description: 'CEFR 参照 · 词频分级 · 开放词典释义',
      words: Object.entries(DATA[language][level]).flatMap(([partOfSpeech, entries]) =>
        entries.split(';').map(entry => {
          const [word, meaning] = entry.split('|').map(value => value.trim());
          return { word, meaning, partOfSpeech, language, level };
        }),
      ).map((entry, index) => {
        if (glosses[index]?.word !== entry.word) throw new Error(`GLOSSES ${language} ${level} is out of step at ${entry.word}`);
        return { ...entry, meanings: { zh: entry.meaning, ...glosses[index].meanings } };
      }).concat(frequencyEntries(language, level)),
    };
  }),
);
