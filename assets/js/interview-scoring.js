/**
 * MockMaster — scoring that works without the AI service (any language).
 * The AI evaluator replaces these numbers when it is reachable; this module makes
 * sure the report is always complete, honest and in the interview language.
 */
(function (global) {
  'use strict';

  var DONT_KNOW = /(don'?t know|dont know|no idea|not sure|can'?t answer|pass|skip|पता नहीं|नहीं पता|मालूम नहीं|माहित नाही|ठाऊक नाही|ખબર નથી|জানি না|தெரியாது|తెలియదు|ಗೊತ್ತಿಲ್ಲ|ಗೊತ್ತಿಲ|അറിയില്ല|ਪਤਾ ਨਹੀਂ|نہیں معلوم)/i;
  var EXAMPLE = /(for example|for instance|such as|e\.g\.|in my (project|internship|job|role)|i (used|built|treated|designed|handled|managed|led|implemented|prepared|taught)|उदाहरण|जैसे|उदा\.|ઉદાહરણ|উদাহরণ|உதாரணம்|ఉదాహరణ|ಉದಾಹರಣೆ|ഉദാഹരണ|ਉਦਾਹਰਣ)/i;

  var TXT = {
    en: { b0: 'The question was not really answered. Read the suggested answer and try again in your own words.',
      b1: 'Too short or missing key points. Answer the question directly first, then add one real example.',
      b2: 'A partial answer. You touched the topic, but it needs clearer structure and a concrete example.',
      b3: 'A solid answer. Add specific details — steps, tools, numbers or results — to make it strong.',
      b4: 'A strong, clear and relevant answer.', skipped: 'Skipped — no answer was given.', covers: 'What a good answer covers:',
      sum: 'You answered {n} of {total} questions. Your overall score is {score}/100.',
      s_complete: 'Answered every question', s_examples: 'Used real examples', s_detail: 'Gave detailed answers', s_relevant: 'Stayed relevant to the questions',
      i_examples: 'Back each answer with one real example from your work, internship or studies.',
      i_structure: 'Start with a one-line direct answer, then explain, then give an example.',
      i_depth: 'Add specifics: the steps you took, the tools or methods you used, and the result.',
      i_complete: 'Try every question — even a partial answer scores better than skipping.',
      n1: 'Practise the lowest-scoring questions again tomorrow, out loud.', n2: 'Write down three real examples from your experience that you can reuse.', n3: 'Take another mock interview in a few days and compare your score.' },
    hi: { b0: 'प्रश्न का सही उत्तर नहीं दिया गया। सुझाया गया उत्तर पढ़ें और अपने शब्दों में फिर से कोशिश करें।',
      b1: 'उत्तर बहुत छोटा है या मुख्य बातें छूट गईं। पहले सीधे उत्तर दें, फिर एक असली उदाहरण जोड़ें।',
      b2: 'आंशिक उत्तर। आपने विषय छुआ, पर बेहतर क्रम और एक ठोस उदाहरण की ज़रूरत है।',
      b3: 'अच्छा उत्तर। इसे मज़बूत बनाने के लिए ठोस बातें जोड़ें — कदम, टूल, आँकड़े या परिणाम।',
      b4: 'मज़बूत, स्पष्ट और प्रासंगिक उत्तर।', skipped: 'छोड़ा गया — कोई उत्तर नहीं दिया।', covers: 'एक अच्छे उत्तर में ये बातें होनी चाहिए:',
      sum: 'आपने {total} में से {n} प्रश्नों के उत्तर दिए। आपका कुल स्कोर {score}/100 है।',
      s_complete: 'सभी प्रश्नों के उत्तर दिए', s_examples: 'असली उदाहरण दिए', s_detail: 'विस्तृत उत्तर दिए', s_relevant: 'प्रश्नों से जुड़े रहे',
      i_examples: 'हर उत्तर के साथ अपने काम, इंटर्नशिप या पढ़ाई से एक असली उदाहरण दें।',
      i_structure: 'पहले एक पंक्ति में सीधा उत्तर दें, फिर समझाएँ, फिर उदाहरण दें।',
      i_depth: 'ठोस बातें जोड़ें: आपने कौन से कदम उठाए, कौन से टूल या तरीके अपनाए, और परिणाम क्या रहा।',
      i_complete: 'हर प्रश्न का उत्तर देने की कोशिश करें — अधूरा उत्तर भी छोड़ने से बेहतर है।',
      n1: 'कम स्कोर वाले प्रश्नों का कल फिर से बोलकर अभ्यास करें।', n2: 'अपने अनुभव से तीन असली उदाहरण लिख लें जिन्हें आप बार-बार इस्तेमाल कर सकें।', n3: 'कुछ दिनों बाद फिर से मॉक इंटरव्यू दें और स्कोर की तुलना करें।' },
    mr: { b0: 'प्रश्नाचे खरे उत्तर दिले गेले नाही. सुचवलेले उत्तर वाचा आणि तुमच्या शब्दांत पुन्हा प्रयत्न करा.',
      b1: 'उत्तर खूप लहान आहे किंवा मुख्य मुद्दे सुटले. आधी थेट उत्तर द्या, मग एक खरे उदाहरण जोडा.',
      b2: 'अर्धवट उत्तर. विषयाला स्पर्श केला, पण स्पष्ट मांडणी आणि ठोस उदाहरण हवे.',
      b3: 'चांगले उत्तर. ते मजबूत करण्यासाठी ठोस तपशील जोडा — पायऱ्या, साधने, आकडे किंवा परिणाम.',
      b4: 'मजबूत, स्पष्ट आणि समर्पक उत्तर.', skipped: 'वगळले — उत्तर दिले नाही.', covers: 'चांगल्या उत्तरात हे मुद्दे असावेत:',
      sum: 'तुम्ही {total} पैकी {n} प्रश्नांची उत्तरे दिली. तुमचे एकूण गुण {score}/100 आहेत.',
      s_complete: 'सर्व प्रश्नांची उत्तरे दिली', s_examples: 'खरी उदाहरणे दिली', s_detail: 'सविस्तर उत्तरे दिली', s_relevant: 'प्रश्नांशी सुसंगत राहिलात',
      i_examples: 'प्रत्येक उत्तरासोबत तुमच्या कामातून, इंटर्नशिपमधून किंवा शिक्षणातून एक खरे उदाहरण द्या.',
      i_structure: 'आधी एका ओळीत थेट उत्तर द्या, मग स्पष्ट करा, मग उदाहरण द्या.',
      i_depth: 'ठोस तपशील जोडा: तुम्ही कोणती पावले उचलली, कोणती साधने वापरली आणि परिणाम काय झाला.',
      i_complete: 'प्रत्येक प्रश्नाचे उत्तर देण्याचा प्रयत्न करा — अर्धवट उत्तरही वगळण्यापेक्षा चांगले.',
      n1: 'कमी गुण मिळालेल्या प्रश्नांचा उद्या पुन्हा मोठ्याने सराव करा.', n2: 'तुमच्या अनुभवातील तीन खरी उदाहरणे लिहून ठेवा.', n3: 'काही दिवसांनी पुन्हा मॉक मुलाखत द्या आणि गुणांची तुलना करा.' },
    gu: { b0: 'પ્રશ્નનો સાચો જવાબ અપાયો નથી. સૂચવેલો જવાબ વાંચો અને તમારા શબ્દોમાં ફરી પ્રયત્ન કરો.',
      b1: 'જવાબ બહુ ટૂંકો છે અથવા મુખ્ય મુદ્દા રહી ગયા. પહેલાં સીધો જવાબ આપો, પછી એક સાચું ઉદાહરણ ઉમેરો.',
      b2: 'અધૂરો જવાબ. વિષયને સ્પર્શ કર્યો, પણ સ્પષ્ટ રજૂઆત અને ચોક્કસ ઉદાહરણ જોઈએ.',
      b3: 'સારો જવાબ. તેને મજબૂત બનાવવા ચોક્કસ વિગતો ઉમેરો — પગલાં, સાધનો, આંકડા કે પરિણામ.',
      b4: 'મજબૂત, સ્પષ્ટ અને સુસંગત જવાબ.', skipped: 'છોડી દીધો — જવાબ આપ્યો નથી.', covers: 'સારા જવાબમાં આ મુદ્દા હોવા જોઈએ:',
      sum: 'તમે {total} માંથી {n} પ્રશ્નોના જવાબ આપ્યા. તમારો કુલ સ્કોર {score}/100 છે.',
      s_complete: 'બધા પ્રશ્નોના જવાબ આપ્યા', s_examples: 'સાચાં ઉદાહરણ આપ્યાં', s_detail: 'વિગતવાર જવાબ આપ્યા', s_relevant: 'પ્રશ્નો સાથે સુસંગત રહ્યા',
      i_examples: 'દરેક જવાબ સાથે તમારા કામ, ઇન્ટર્નશિપ કે અભ્યાસમાંથી એક સાચું ઉદાહરણ આપો.',
      i_structure: 'પહેલાં એક લાઇનમાં સીધો જવાબ આપો, પછી સમજાવો, પછી ઉદાહરણ આપો.',
      i_depth: 'ચોક્કસ વિગતો ઉમેરો: તમે કયાં પગલાં લીધાં, કયાં સાધનો વાપર્યાં, અને પરિણામ શું આવ્યું.',
      i_complete: 'દરેક પ્રશ્નનો જવાબ આપવાનો પ્રયત્ન કરો — અધૂરો જવાબ પણ છોડવા કરતાં સારો છે.',
      n1: 'ઓછા સ્કોરવાળા પ્રશ્નોનો કાલે ફરી મોટેથી અભ્યાસ કરો.', n2: 'તમારા અનુભવમાંથી ત્રણ સાચાં ઉદાહરણ લખી રાખો.', n3: 'થોડા દિવસ પછી ફરી મૉક ઇન્ટરવ્યૂ આપો અને સ્કોર સરખાવો.' },
    bn: { b0: 'প্রশ্নের আসল উত্তর দেওয়া হয়নি। প্রস্তাবিত উত্তর পড়ুন এবং নিজের ভাষায় আবার চেষ্টা করুন।',
      b1: 'উত্তর খুব ছোট বা মূল বিষয় বাদ পড়েছে। আগে সরাসরি উত্তর দিন, তারপর একটি বাস্তব উদাহরণ যোগ করুন।',
      b2: 'আংশিক উত্তর। বিষয়টি ছুঁয়েছেন, তবে স্পষ্ট গঠন আর একটি নির্দিষ্ট উদাহরণ দরকার।',
      b3: 'ভালো উত্তর। আরও শক্তিশালী করতে নির্দিষ্ট তথ্য যোগ করুন — ধাপ, টুল, সংখ্যা বা ফলাফল।',
      b4: 'শক্তিশালী, স্পষ্ট ও প্রাসঙ্গিক উত্তর।', skipped: 'বাদ দেওয়া হয়েছে — উত্তর দেওয়া হয়নি।', covers: 'একটি ভালো উত্তরে যা থাকা উচিত:',
      sum: 'আপনি {total}টির মধ্যে {n}টি প্রশ্নের উত্তর দিয়েছেন। আপনার মোট স্কোর {score}/100।',
      s_complete: 'সব প্রশ্নের উত্তর দিয়েছেন', s_examples: 'বাস্তব উদাহরণ দিয়েছেন', s_detail: 'বিস্তারিত উত্তর দিয়েছেন', s_relevant: 'প্রশ্নের সঙ্গে প্রাসঙ্গিক ছিলেন',
      i_examples: 'প্রতিটি উত্তরে আপনার কাজ, ইন্টার্নশিপ বা পড়াশোনা থেকে একটি বাস্তব উদাহরণ দিন।',
      i_structure: 'আগে এক লাইনে সরাসরি উত্তর দিন, তারপর ব্যাখ্যা করুন, তারপর উদাহরণ দিন।',
      i_depth: 'নির্দিষ্ট তথ্য যোগ করুন: কী কী ধাপ নিয়েছিলেন, কোন টুল বা পদ্ধতি ব্যবহার করেছিলেন, আর ফলাফল কী হয়েছিল।',
      i_complete: 'প্রতিটি প্রশ্নের উত্তর দেওয়ার চেষ্টা করুন — আংশিক উত্তরও বাদ দেওয়ার চেয়ে ভালো।',
      n1: 'কম স্কোরের প্রশ্নগুলো কাল আবার জোরে বলে অনুশীলন করুন।', n2: 'আপনার অভিজ্ঞতা থেকে তিনটি বাস্তব উদাহরণ লিখে রাখুন।', n3: 'কয়েক দিন পরে আবার মক ইন্টারভিউ দিন এবং স্কোর তুলনা করুন।' },
    ta: { b0: 'கேள்விக்கு உண்மையில் பதில் சொல்லப்படவில்லை. பரிந்துரைக்கப்பட்ட பதிலைப் படித்து, உங்கள் சொந்த வார்த்தைகளில் மீண்டும் முயற்சி செய்யுங்கள்.',
      b1: 'பதில் மிகச் சிறியது அல்லது முக்கியக் கருத்துகள் விடுபட்டுள்ளன. முதலில் நேரடியாகப் பதில் சொல்லி, பிறகு ஒரு உண்மையான உதாரணம் சேருங்கள்.',
      b2: 'பகுதி பதில். தலைப்பைத் தொட்டீர்கள், ஆனால் தெளிவான அமைப்பும் ஒரு குறிப்பிட்ட உதாரணமும் தேவை.',
      b3: 'நல்ல பதில். அதை வலுவாக்க குறிப்பிட்ட விவரங்களைச் சேருங்கள் — படிகள், கருவிகள், எண்கள் அல்லது முடிவுகள்.',
      b4: 'வலுவான, தெளிவான, பொருத்தமான பதில்.', skipped: 'தவிர்க்கப்பட்டது — பதில் இல்லை.', covers: 'ஒரு நல்ல பதிலில் இருக்க வேண்டியவை:',
      sum: '{total} கேள்விகளில் {n} கேள்விகளுக்குப் பதில் சொன்னீர்கள். உங்கள் மொத்த மதிப்பெண் {score}/100.',
      s_complete: 'எல்லாக் கேள்விகளுக்கும் பதில் சொன்னீர்கள்', s_examples: 'உண்மையான உதாரணங்கள் தந்தீர்கள்', s_detail: 'விரிவான பதில்கள் தந்தீர்கள்', s_relevant: 'கேள்விகளுக்குப் பொருத்தமாக இருந்தீர்கள்',
      i_examples: 'ஒவ்வொரு பதிலுக்கும் உங்கள் வேலை, பயிற்சி அல்லது படிப்பிலிருந்து ஒரு உண்மையான உதாரணம் தாருங்கள்.',
      i_structure: 'முதலில் ஒரு வரியில் நேரடிப் பதில், பிறகு விளக்கம், பிறகு உதாரணம்.',
      i_depth: 'குறிப்பிட்ட விவரங்களைச் சேருங்கள்: நீங்கள் எடுத்த படிகள், பயன்படுத்திய கருவிகள் அல்லது முறைகள், கிடைத்த முடிவு.',
      i_complete: 'ஒவ்வொரு கேள்விக்கும் பதில் சொல்ல முயலுங்கள் — பகுதி பதிலும் தவிர்ப்பதை விடச் சிறந்தது.',
      n1: 'குறைந்த மதிப்பெண் பெற்ற கேள்விகளை நாளை மீண்டும் சத்தமாகப் பயிற்சி செய்யுங்கள்.', n2: 'உங்கள் அனுபவத்திலிருந்து மூன்று உண்மையான உதாரணங்களை எழுதி வையுங்கள்.', n3: 'சில நாட்களில் மீண்டும் மாதிரி நேர்காணல் செய்து மதிப்பெண்ணை ஒப்பிடுங்கள்.' },
    te: { b0: 'ప్రశ్నకు నిజంగా సమాధానం ఇవ్వలేదు. సూచించిన సమాధానం చదివి, మీ మాటల్లో మళ్ళీ ప్రయత్నించండి.',
      b1: 'సమాధానం చాలా చిన్నది లేదా ముఖ్యాంశాలు లేవు. ముందుగా నేరుగా సమాధానం చెప్పి, తర్వాత ఒక నిజమైన ఉదాహరణ జోడించండి.',
      b2: 'పాక్షిక సమాధానం. అంశాన్ని తాకారు, కానీ స్పష్టమైన క్రమం, ఒక నిర్దిష్ట ఉదాహరణ అవసరం.',
      b3: 'మంచి సమాధానం. దాన్ని బలంగా చేయడానికి నిర్దిష్ట వివరాలు జోడించండి — దశలు, సాధనాలు, సంఖ్యలు లేదా ఫలితాలు.',
      b4: 'బలమైన, స్పష్టమైన, సంబంధిత సమాధానం.', skipped: 'దాటవేయబడింది — సమాధానం లేదు.', covers: 'మంచి సమాధానంలో ఉండాల్సినవి:',
      sum: 'మీరు {total} ప్రశ్నలలో {n} ప్రశ్నలకు సమాధానం ఇచ్చారు. మీ మొత్తం స్కోరు {score}/100.',
      s_complete: 'అన్ని ప్రశ్నలకు సమాధానం ఇచ్చారు', s_examples: 'నిజమైన ఉదాహరణలు ఇచ్చారు', s_detail: 'వివరమైన సమాధానాలు ఇచ్చారు', s_relevant: 'ప్రశ్నలకు సంబంధించి మాట్లాడారు',
      i_examples: 'ప్రతి సమాధానానికి మీ పని, ఇంటర్న్‌షిప్ లేదా చదువు నుండి ఒక నిజమైన ఉదాహరణ ఇవ్వండి.',
      i_structure: 'ముందుగా ఒక వాక్యంలో నేరుగా సమాధానం, తర్వాత వివరణ, తర్వాత ఉదాహరణ.',
      i_depth: 'నిర్దిష్ట వివరాలు జోడించండి: మీరు వేసిన అడుగులు, వాడిన సాధనాలు లేదా పద్ధతులు, వచ్చిన ఫలితం.',
      i_complete: 'ప్రతి ప్రశ్నకు సమాధానం ఇవ్వడానికి ప్రయత్నించండి — పాక్షిక సమాధానం కూడా దాటవేయడం కంటే మేలు.',
      n1: 'తక్కువ స్కోరు వచ్చిన ప్రశ్నలను రేపు మళ్ళీ బిగ్గరగా సాధన చేయండి.', n2: 'మీ అనుభవం నుండి మూడు నిజమైన ఉదాహరణలు రాసి పెట్టుకోండి.', n3: 'కొన్ని రోజుల తర్వాత మళ్ళీ మాక్ ఇంటర్వ్యూ చేసి స్కోరు పోల్చండి.' },
    kn: { b0: 'ಪ್ರಶ್ನೆಗೆ ನಿಜವಾಗಿ ಉತ್ತರ ಕೊಟ್ಟಿಲ್ಲ. ಸೂಚಿಸಿದ ಉತ್ತರ ಓದಿ, ನಿಮ್ಮ ಮಾತುಗಳಲ್ಲಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
      b1: 'ಉತ್ತರ ತುಂಬಾ ಚಿಕ್ಕದು ಅಥವಾ ಮುಖ್ಯ ಅಂಶಗಳು ಬಿಟ್ಟುಹೋಗಿವೆ. ಮೊದಲು ನೇರವಾಗಿ ಉತ್ತರಿಸಿ, ನಂತರ ಒಂದು ನಿಜವಾದ ಉದಾಹರಣೆ ಸೇರಿಸಿ.',
      b2: 'ಭಾಗಶಃ ಉತ್ತರ. ವಿಷಯ ಮುಟ್ಟಿದ್ದೀರಿ, ಆದರೆ ಸ್ಪಷ್ಟ ರಚನೆ ಮತ್ತು ಒಂದು ನಿರ್ದಿಷ್ಟ ಉದಾಹರಣೆ ಬೇಕು.',
      b3: 'ಒಳ್ಳೆಯ ಉತ್ತರ. ಅದನ್ನು ಬಲಪಡಿಸಲು ನಿರ್ದಿಷ್ಟ ವಿವರ ಸೇರಿಸಿ — ಹಂತಗಳು, ಸಾಧನಗಳು, ಸಂಖ್ಯೆಗಳು ಅಥವಾ ಫಲಿತಾಂಶ.',
      b4: 'ಬಲವಾದ, ಸ್ಪಷ್ಟ ಮತ್ತು ಸಂಬಂಧಿತ ಉತ್ತರ.', skipped: 'ಬಿಟ್ಟುಬಿಡಲಾಗಿದೆ — ಉತ್ತರ ಕೊಟ್ಟಿಲ್ಲ.', covers: 'ಒಳ್ಳೆಯ ಉತ್ತರದಲ್ಲಿ ಇರಬೇಕಾದವು:',
      sum: 'ನೀವು {total} ಪ್ರಶ್ನೆಗಳಲ್ಲಿ {n} ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿದ್ದೀರಿ. ನಿಮ್ಮ ಒಟ್ಟು ಅಂಕ {score}/100.',
      s_complete: 'ಎಲ್ಲ ಪ್ರಶ್ನೆಗಳಿಗೆ ಉತ್ತರಿಸಿದಿರಿ', s_examples: 'ನಿಜವಾದ ಉದಾಹರಣೆ ಕೊಟ್ಟಿರಿ', s_detail: 'ವಿವರವಾದ ಉತ್ತರ ಕೊಟ್ಟಿರಿ', s_relevant: 'ಪ್ರಶ್ನೆಗಳಿಗೆ ಸಂಬಂಧಿಸಿ ಮಾತನಾಡಿದಿರಿ',
      i_examples: 'ಪ್ರತಿ ಉತ್ತರದ ಜೊತೆ ನಿಮ್ಮ ಕೆಲಸ, ಇಂಟರ್ನ್‌ಶಿಪ್ ಅಥವಾ ಓದಿನಿಂದ ಒಂದು ನಿಜವಾದ ಉದಾಹರಣೆ ಕೊಡಿ.',
      i_structure: 'ಮೊದಲು ಒಂದು ಸಾಲಿನಲ್ಲಿ ನೇರ ಉತ್ತರ, ನಂತರ ವಿವರಣೆ, ನಂತರ ಉದಾಹರಣೆ.',
      i_depth: 'ನಿರ್ದಿಷ್ಟ ವಿವರ ಸೇರಿಸಿ: ನೀವು ಇಟ್ಟ ಹೆಜ್ಜೆಗಳು, ಬಳಸಿದ ಸಾಧನಗಳು ಅಥವಾ ವಿಧಾನಗಳು, ಮತ್ತು ಫಲಿತಾಂಶ.',
      i_complete: 'ಪ್ರತಿ ಪ್ರಶ್ನೆಗೆ ಉತ್ತರಿಸಲು ಪ್ರಯತ್ನಿಸಿ — ಭಾಗಶಃ ಉತ್ತರವೂ ಬಿಡುವುದಕ್ಕಿಂತ ಉತ್ತಮ.',
      n1: 'ಕಡಿಮೆ ಅಂಕ ಬಂದ ಪ್ರಶ್ನೆಗಳನ್ನು ನಾಳೆ ಮತ್ತೆ ಜೋರಾಗಿ ಅಭ್ಯಾಸ ಮಾಡಿ.', n2: 'ನಿಮ್ಮ ಅನುಭವದಿಂದ ಮೂರು ನಿಜವಾದ ಉದಾಹರಣೆಗಳನ್ನು ಬರೆದಿಡಿ.', n3: 'ಕೆಲವು ದಿನಗಳ ನಂತರ ಮತ್ತೆ ಮಾಕ್ ಸಂದರ್ಶನ ಮಾಡಿ ಅಂಕ ಹೋಲಿಸಿ.' },
    ml: { b0: 'ചോദ്യത്തിന് ശരിയായ ഉത്തരം നൽകിയില്ല. നിർദ്ദേശിച്ച ഉത്തരം വായിച്ച് സ്വന്തം വാക്കുകളിൽ വീണ്ടും ശ്രമിക്കുക.',
      b1: 'ഉത്തരം വളരെ ചെറുതാണ് അല്ലെങ്കിൽ പ്രധാന കാര്യങ്ങൾ വിട്ടുപോയി. ആദ്യം നേരിട്ട് ഉത്തരം പറഞ്ഞ്, പിന്നെ ഒരു യഥാർത്ഥ ഉദാഹരണം ചേർക്കുക.',
      b2: 'ഭാഗിക ഉത്തരം. വിഷയം തൊട്ടു, പക്ഷേ വ്യക്തമായ ഘടനയും ഒരു കൃത്യമായ ഉദാഹരണവും വേണം.',
      b3: 'നല്ല ഉത്തരം. കൂടുതൽ ശക്തമാക്കാൻ കൃത്യമായ വിവരങ്ങൾ ചേർക്കുക — ഘട്ടങ്ങൾ, ടൂളുകൾ, സംഖ്യകൾ അല്ലെങ്കിൽ ഫലങ്ങൾ.',
      b4: 'ശക്തവും വ്യക്തവും പ്രസക്തവുമായ ഉത്തരം.', skipped: 'ഒഴിവാക്കി — ഉത്തരം നൽകിയില്ല.', covers: 'ഒരു നല്ല ഉത്തരത്തിൽ ഉണ്ടാകേണ്ടത്:',
      sum: '{total} ചോദ്യങ്ങളിൽ {n} എണ്ണത്തിന് നിങ്ങൾ ഉത്തരം നൽകി. നിങ്ങളുടെ ആകെ സ്കോർ {score}/100.',
      s_complete: 'എല്ലാ ചോദ്യങ്ങൾക്കും ഉത്തരം നൽകി', s_examples: 'യഥാർത്ഥ ഉദാഹരണങ്ങൾ നൽകി', s_detail: 'വിശദമായ ഉത്തരങ്ങൾ നൽകി', s_relevant: 'ചോദ്യങ്ങൾക്ക് പ്രസക്തമായി സംസാരിച്ചു',
      i_examples: 'ഓരോ ഉത്തരത്തിലും നിങ്ങളുടെ ജോലി, ഇന്റേൺഷിപ്പ് അല്ലെങ്കിൽ പഠനത്തിൽ നിന്ന് ഒരു യഥാർത്ഥ ഉദാഹരണം നൽകുക.',
      i_structure: 'ആദ്യം ഒറ്റ വരിയിൽ നേരിട്ടുള്ള ഉത്തരം, പിന്നെ വിശദീകരണം, പിന്നെ ഉദാഹരണം.',
      i_depth: 'കൃത്യമായ വിവരങ്ങൾ ചേർക്കുക: നിങ്ങൾ എടുത്ത ഘട്ടങ്ങൾ, ഉപയോഗിച്ച ടൂളുകൾ അല്ലെങ്കിൽ രീതികൾ, ലഭിച്ച ഫലം.',
      i_complete: 'എല്ലാ ചോദ്യങ്ങൾക്കും ഉത്തരം നൽകാൻ ശ്രമിക്കുക — ഭാഗിക ഉത്തരം പോലും ഒഴിവാക്കുന്നതിനേക്കാൾ നല്ലതാണ്.',
      n1: 'കുറഞ്ഞ സ്കോർ ലഭിച്ച ചോദ്യങ്ങൾ നാളെ വീണ്ടും ഉറക്കെ പരിശീലിക്കുക.', n2: 'നിങ്ങളുടെ അനുഭവത്തിൽ നിന്ന് മൂന്ന് യഥാർത്ഥ ഉദാഹരണങ്ങൾ എഴുതിവെക്കുക.', n3: 'കുറച്ചു ദിവസം കഴിഞ്ഞ് വീണ്ടും മോക്ക് ഇന്റർവ്യൂ ചെയ്ത് സ്കോർ താരതമ്യം ചെയ്യുക.' },
    pa: { b0: 'ਸਵਾਲ ਦਾ ਅਸਲ ਜਵਾਬ ਨਹੀਂ ਦਿੱਤਾ ਗਿਆ। ਸੁਝਾਇਆ ਜਵਾਬ ਪੜ੍ਹੋ ਅਤੇ ਆਪਣੇ ਸ਼ਬਦਾਂ ਵਿੱਚ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।',
      b1: 'ਜਵਾਬ ਬਹੁਤ ਛੋਟਾ ਹੈ ਜਾਂ ਮੁੱਖ ਗੱਲਾਂ ਰਹਿ ਗਈਆਂ। ਪਹਿਲਾਂ ਸਿੱਧਾ ਜਵਾਬ ਦਿਓ, ਫਿਰ ਇੱਕ ਸੱਚੀ ਉਦਾਹਰਣ ਜੋੜੋ।',
      b2: 'ਅਧੂਰਾ ਜਵਾਬ। ਵਿਸ਼ੇ ਨੂੰ ਛੂਹਿਆ, ਪਰ ਸਾਫ਼ ਤਰਤੀਬ ਅਤੇ ਇੱਕ ਠੋਸ ਉਦਾਹਰਣ ਦੀ ਲੋੜ ਹੈ।',
      b3: 'ਵਧੀਆ ਜਵਾਬ। ਇਸਨੂੰ ਮਜ਼ਬੂਤ ਬਣਾਉਣ ਲਈ ਠੋਸ ਵੇਰਵੇ ਜੋੜੋ — ਕਦਮ, ਟੂਲ, ਅੰਕੜੇ ਜਾਂ ਨਤੀਜੇ।',
      b4: 'ਮਜ਼ਬੂਤ, ਸਾਫ਼ ਅਤੇ ਢੁਕਵਾਂ ਜਵਾਬ।', skipped: 'ਛੱਡਿਆ ਗਿਆ — ਕੋਈ ਜਵਾਬ ਨਹੀਂ।', covers: 'ਇੱਕ ਵਧੀਆ ਜਵਾਬ ਵਿੱਚ ਇਹ ਗੱਲਾਂ ਹੋਣ:',
      sum: 'ਤੁਸੀਂ {total} ਵਿੱਚੋਂ {n} ਸਵਾਲਾਂ ਦੇ ਜਵਾਬ ਦਿੱਤੇ। ਤੁਹਾਡਾ ਕੁੱਲ ਸਕੋਰ {score}/100 ਹੈ।',
      s_complete: 'ਸਾਰੇ ਸਵਾਲਾਂ ਦੇ ਜਵਾਬ ਦਿੱਤੇ', s_examples: 'ਸੱਚੀਆਂ ਉਦਾਹਰਣਾਂ ਦਿੱਤੀਆਂ', s_detail: 'ਵਿਸਥਾਰ ਨਾਲ ਜਵਾਬ ਦਿੱਤੇ', s_relevant: 'ਸਵਾਲਾਂ ਨਾਲ ਜੁੜੇ ਰਹੇ',
      i_examples: 'ਹਰ ਜਵਾਬ ਨਾਲ ਆਪਣੇ ਕੰਮ, ਇੰਟਰਨਸ਼ਿਪ ਜਾਂ ਪੜ੍ਹਾਈ ਵਿੱਚੋਂ ਇੱਕ ਸੱਚੀ ਉਦਾਹਰਣ ਦਿਓ।',
      i_structure: 'ਪਹਿਲਾਂ ਇੱਕ ਲਾਈਨ ਵਿੱਚ ਸਿੱਧਾ ਜਵਾਬ, ਫਿਰ ਵਿਆਖਿਆ, ਫਿਰ ਉਦਾਹਰਣ।',
      i_depth: 'ਠੋਸ ਵੇਰਵੇ ਜੋੜੋ: ਤੁਸੀਂ ਕਿਹੜੇ ਕਦਮ ਚੁੱਕੇ, ਕਿਹੜੇ ਟੂਲ ਜਾਂ ਤਰੀਕੇ ਵਰਤੇ, ਅਤੇ ਨਤੀਜਾ ਕੀ ਰਿਹਾ।',
      i_complete: 'ਹਰ ਸਵਾਲ ਦਾ ਜਵਾਬ ਦੇਣ ਦੀ ਕੋਸ਼ਿਸ਼ ਕਰੋ — ਅਧੂਰਾ ਜਵਾਬ ਵੀ ਛੱਡਣ ਨਾਲੋਂ ਚੰਗਾ ਹੈ।',
      n1: 'ਘੱਟ ਸਕੋਰ ਵਾਲੇ ਸਵਾਲਾਂ ਦਾ ਕੱਲ੍ਹ ਫਿਰ ਉੱਚੀ ਬੋਲ ਕੇ ਅਭਿਆਸ ਕਰੋ।', n2: 'ਆਪਣੇ ਤਜਰਬੇ ਵਿੱਚੋਂ ਤਿੰਨ ਸੱਚੀਆਂ ਉਦਾਹਰਣਾਂ ਲਿਖ ਕੇ ਰੱਖੋ।', n3: 'ਕੁਝ ਦਿਨਾਂ ਬਾਅਦ ਫਿਰ ਮੌਕ ਇੰਟਰਵਿਊ ਦਿਓ ਅਤੇ ਸਕੋਰ ਦੀ ਤੁਲਨਾ ਕਰੋ।' }
  };
  function tx(code, key, vars) {
    var table = TXT[code] || TXT.en;
    var s = table[key] != null ? table[key] : TXT.en[key];
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
  }

  function tokens(s) {
    return String(s || '').toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(function (w) { return w.length > 3; });
  }

  /** Language-independent first estimate; replaced by AI grading when available */
  function quickScore(a) {
    if (a.skipped) return { score: 5, relevance: 0, depth: 0, clarity: 0 };
    var text = String(a.answer || '').trim();
    var words = text.split(/\s+/).filter(Boolean);
    var n = words.length;
    if (!n) return { score: 5, relevance: 0, depth: 0, clarity: 0 };
    if (DONT_KNOW.test(text) && n < 14) return { score: 15, relevance: 10, depth: 5, clarity: 30 };

    var depth = Math.min(100, Math.round(n < 6 ? 15 : n < 15 ? 35 : n < 35 ? 55 : n < 70 ? 75 : 88));
    var ref = tokens([a.question, a.basedOn, a.idealAnswer].join(' '));
    var refSet = {}; ref.forEach(function (w) { refSet[w.slice(0, 6)] = 1; });
    var hits = 0, ans = tokens(text), seen = {};
    ans.forEach(function (w) { var k = w.slice(0, 6); if (refSet[k] && !seen[k]) { seen[k] = 1; hits++; } });
    var relevance = Math.min(100, 35 + hits * 9 + (EXAMPLE.test(text) ? 10 : 0));
    var sentences = text.split(/[.!?।॥\n]+/).filter(function (x) { return x.trim().split(/\s+/).length >= 3; }).length;
    var clarity = Math.min(100, 40 + Math.min(4, sentences) * 12 + (n > 200 ? -10 : 0));
    var score = Math.round(relevance * 0.5 + depth * 0.3 + clarity * 0.2);
    if (EXAMPLE.test(text)) score += 5;
    if (n < 12) score = Math.min(score, 45);
    return { score: Math.max(10, Math.min(92, score)), relevance: relevance, depth: depth, clarity: clarity };
  }

  var NON_LATIN = /^(hi|mr|gu|bn|ta|te|kn|ml|pa|or|ur|as|ar|ja|zh)$/;
  function wrongScript(text, code) {
    if (!NON_LATIN.test(code || '')) return false;
    var t = String(text || '').replace(/\[[^\]]*\]/g, '');
    var latin = (t.match(/[A-Za-z]/g) || []).length;
    var other = (t.match(/[^\u0000-\u024F\s\d.,!?;:'"()\-–—\/%]/g) || []).length;
    return latin >= 6 && latin > other;
  }
  /** Fill missing or wrong-language feedback with the offline version (always in the right language) */
  function repairFeedback(a, code) {
    var fb = offlineFeedback(a, code);
    ['evaluation', 'betterAnswer', 'improvement'].forEach(function (k) {
      if (!a[k] || wrongScript(a[k], code)) a[k] = fb[k];
    });
    a.strengths = (a.strengths || []).filter(function (x) { return !wrongScript(x, code); });
    if (a.score == null) a.score = fb.score;
    return a;
  }

  function band(score) { return score < 30 ? 'b0' : score < 50 ? 'b1' : score < 70 ? 'b2' : score < 85 ? 'b3' : 'b4'; }

  function offlineFeedback(a, code) {
    var q = quickScore(a);
    var ideal = a.idealAnswer && a.idealAnswer.length > 30 && !wrongScript(a.idealAnswer, code) ? a.idealAnswer : '';
    var expl = a.explain && !wrongScript(a.explain, code) ? a.explain : '';
    var suggested = ideal || (expl ? tx(code, 'covers') + ' ' + expl : tx(code, 'i_structure'));
    return {
      score: q.score, relevance: q.relevance, depth: q.depth, clarity: q.clarity,
      evaluation: a.skipped ? tx(code, 'skipped') : tx(code, band(q.score)),
      betterAnswer: suggested,
      improvement: a.skipped ? tx(code, 'i_complete') : (q.depth < 50 ? tx(code, 'i_depth') : !EXAMPLE.test(a.answer || '') ? tx(code, 'i_examples') : tx(code, 'i_structure')),
      strengths: [], graded: 'offline'
    };
  }

  function avg(list, key) {
    var v = list.map(function (a) { return Number(a[key]); }).filter(function (n) { return !isNaN(n); });
    return v.length ? Math.round(v.reduce(function (x, y) { return x + y; }, 0) / v.length) : 0;
  }

  /** Overall + category scores. Skipped questions count as 0-ish so skipping never helps. */
  function aggregate(answers) {
    var overall = avg(answers, 'score');
    var answered = answers.filter(function (a) { return !a.skipped; });
    var delivery = answered.length ? Math.round(answered.reduce(function (s, a) {
      var wpm = a.durationSec ? (String(a.answer || '').split(/\s+/).length / a.durationSec) * 60 : 0;
      var pace = wpm === 0 ? 60 : wpm < 40 ? 55 : wpm > 200 ? 60 : 85;      // typed answers are slower — never punish hard
      var helped = Math.max(0, 100 - (a.explainCount || 0) * 10);
      return s + Math.round(pace * 0.6 + helped * 0.4);
    }, 0) / answered.length) : 0;
    return {
      overall: Math.max(0, Math.min(100, overall)),
      categories: {
        relevance: avg(answers, 'relevance'), depth: avg(answers, 'depth'), clarity: avg(answers, 'clarity'),
        delivery: delivery, completion: Math.round((answered.length / Math.max(1, answers.length)) * 100)
      }
    };
  }

  function offlineSummary(answers, totals, code) {
    var answered = answers.filter(function (a) { return !a.skipped; });
    var withEx = answered.filter(function (a) { return EXAMPLE.test(a.answer || ''); }).length;
    var strengths = [], improvements = [];
    if (answered.length === answers.length) strengths.push(tx(code, 's_complete'));
    if (withEx >= Math.ceil(answered.length / 2) && withEx) strengths.push(tx(code, 's_examples'));
    if (totals.categories.depth >= 60) strengths.push(tx(code, 's_detail'));
    if (totals.categories.relevance >= 60) strengths.push(tx(code, 's_relevant'));
    if (answered.length < answers.length) improvements.push(tx(code, 'i_complete'));
    if (withEx < Math.ceil(answered.length / 2)) improvements.push(tx(code, 'i_examples'));
    if (totals.categories.depth < 60) improvements.push(tx(code, 'i_depth'));
    improvements.push(tx(code, 'i_structure'));
    return {
      summary: tx(code, 'sum', { n: answered.length, total: answers.length, score: totals.overall }) + ' ' + tx(code, band(totals.overall)),
      strengths: strengths.slice(0, 3), improvements: improvements.slice(0, 3),
      nextSteps: [tx(code, 'n1'), tx(code, 'n2'), tx(code, 'n3')]
    };
  }

  global.InterviewScoring = { wrongScript: wrongScript, repairFeedback: repairFeedback, quickScore: quickScore, offlineFeedback: offlineFeedback, aggregate: aggregate, offlineSummary: offlineSummary, band: band };
})(typeof window !== 'undefined' ? window : globalThis);
