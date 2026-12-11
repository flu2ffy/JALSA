// These prompts replace repetitive, unusually technical, or heavily date-based stock questions.
export const refreshedWhiteLie = {
  "bilingual-2": {
    prompt: "Which marine mammal sometimes floats on its back and uses a stone to open a shell?",
    promptAr: "أي حيوان ثديي بحري يطفو أحيانًا على ظهره ويستخدم حجرًا لفتح صدفة؟",
    answer: "Sea otter", answerAr: "قضاعة البحر", aliases: ["Sea otters", "ثعلب البحر", "القضاعة البحرية"],
    category: "science", difficulty: "medium"
  },
  "curated-num-7": {
    prompt: "How many hearts does an octopus use to circulate blood to its gills and the rest of its body?",
    promptAr: "كم قلبًا يستخدم الأخطبوط لضخ الدم إلى الخياشيم وبقية جسمه؟",
    answer: 3, category: "science", difficulty: "medium"
  },
  "curated-num-8": {
    prompt: "On the Moon, about how many Earth days pass from one sunrise to the next at the same spot near the equator? Round to the nearest whole day.",
    promptAr: "كم يومًا أرضيًا تقريبًا يفصل بين شروقين متتاليين في المكان نفسه قرب خط استواء القمر؟ قرّب لأقرب يوم.",
    answer: 30, category: "science", difficulty: "medium"
  },
  "curated-num-13": {
    prompt: "Roughly how many minutes does sunlight take to get to Earth? Round to the nearest minute.",
    promptAr: "كم دقيقة تقريبًا يستغرق ضوء الشمس ليصل إلى الأرض؟ قرّب لأقرب دقيقة.",
    answer: 8, category: "science", difficulty: "medium"
  },
  "curated-word-61": {
    prompt: "What rock makes up the dark, naturally fitted columns at the Giant’s Causeway?",
    promptAr: "ما الصخر الذي تكوّن منه أعمدة جسر العمالقة الداكنة والمتراصّة طبيعيًا؟",
    answer: "Basalt", answerAr: "البازلت", aliases: ["صخر البازلت"],
    category: "geography", difficulty: "medium", sourceUrl: "https://www.daera-ni.gov.uk/articles/giants-causeway-national-nature-reserve"
  },
  "rounds2-science-word-8": {
    prompt: "What group of pigments in a flamingo’s food gives it its characteristic pink colour?",
    promptAr: "أي مجموعة من الأصباغ الموجودة في طعام النحام تمنحه لونه الوردي المميز؟",
    answer: "Carotenoids", answerAr: "الكاروتينات", aliases: ["Carotenoid", "كاروتينات"],
    category: "science", difficulty: "medium"
  },
  "rounds2-science-word-9": {
    prompt: "Which food crop has cultivars whose tiny flowers are traditionally pollinated by hand shortly after they open to produce an aromatic pod?",
    promptAr: "أي محصول عطري تُلقّح أزهاره الصغيرة يدويًا غالبًا بعد تفتحها بقليل لكي تنتج قرونًا تُستخدم في الحلويات؟",
    answer: "Vanilla", answerAr: "الفانيليا", aliases: ["Vanilla orchid", "الفانيلا", "فانيليا"],
    category: "science", difficulty: "medium"
  },
  "rounds2-geography-number-14": {
    prompt: "How many national capitals sit on the Danube itself, including Vienna and Budapest?",
    promptAr: "كم عاصمة وطنية تقع على نهر الدانوب نفسه، بما فيها فيينا وبودابست؟",
    answer: 4, category: "geography", difficulty: "medium"
  },
  "rounds2-history-word-22": {
    prompt: "The Rosetta Stone helped scholars read scripts they had long struggled to interpret. What name is given to the ancient Egyptian picture signs at the top?",
    promptAr: "ساعد حجر رشيد في قراءة كتابات تعذّر فهمها طويلًا. ما اسم الكتابة التصويرية المصرية القديمة أعلى الحجر؟",
    answer: "Hieroglyphs", answerAr: "الهيروغليفية", aliases: ["Egyptian hieroglyphs", "Hieroglyphics", "الكتابة الهيروغليفية"],
    category: "history", difficulty: "medium", sourceUrl: "https://www.britishmuseum.org/collection/object/Y_EA24"
  },
  "rounds2-history-number-2": {
    prompt: "On a traditional dartboard, how many numbered wedges surround the bullseye?",
    promptAr: "كم قطاعًا مرقّمًا يحيط بمركز لوحة رمي السهام التقليدية؟",
    answer: 20, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-3": {
    prompt: "On a standard clock face, how many degrees does the hour hand move in one hour?",
    promptAr: "على قرص ساعة عادية، كم درجة يتحرك عقرب الساعات خلال ساعة واحدة؟",
    answer: 30, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-4": {
    prompt: "Apollo 11 touched down on the Moon, but one astronaut stayed in orbit. How many actually stepped onto the surface on that mission?",
    promptAr: "هبطت أبولو ١١ على القمر وبقي أحد روادها في المدار. كم رائدًا مشى على السطح خلال المهمة؟",
    answer: 2, category: "history", difficulty: "medium"
  },
  "rounds2-history-number-5": {
    prompt: "How many squares make up the outer edge of a standard Monopoly board, including all four corners?",
    promptAr: "كم خانة تقع على الحافة الخارجية للوحة مونوبولي العادية، بما في ذلك الزوايا الأربع؟",
    answer: 40, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-6": {
    prompt: "Repeated as a white light around the world, the classic SOS distress signal uses how many short and long flashes in total?",
    promptAr: "عند إرسال إشارة الاستغاثة «SOS» بالضوء، كم ومضة قصيرة وطويلة فيها إجمالًا؟",
    answer: 9, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-7": {
    prompt: "How many players start for one team in a standard indoor volleyball match?",
    promptAr: "كم لاعبًا يبدأ في الملعب مع كل فريق في مباراة كرة طائرة داخلية عادية؟",
    answer: 6, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-15": {
    prompt: "How many keys are black on a standard 88-key piano?",
    promptAr: "كم مفتاحًا أسود في بيانو قياسي يحتوي على ٨٨ مفتاحًا؟",
    answer: 36, category: "general", difficulty: "medium"
  },
  "rounds2-history-number-18": {
    prompt: "In a standard eight-team knockout tournament with no third-place match, how many matches are needed to crown the winner?",
    promptAr: "كم مباراة تحتاج بطولة من ثمانية فرق بنظام خروج المغلوب لتحديد البطل، من دون مباراة المركز الثالث؟",
    answer: 7, category: "general", difficulty: "medium"
  },
  "rounds2-general-number-13": {
    prompt: "How many possible four-digit PINs exist if 0000 is allowed and digits can repeat?",
    promptAr: "كم رمزًا سريًا من أربعة أرقام يمكن تكوينه إذا سُمح بالرمز ٠٠٠٠ وبتكرار الأرقام؟",
    answer: 10000, category: "general", difficulty: "medium"
  }
};
