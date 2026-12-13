/**
 * MockMaster — professional streams (fields).
 * Detects the candidate's field from resume / job text, supplies field-specific
 * interview types, a skill lexicon for the resume parser, and an offline question
 * bank used when the AI service is unreachable.
 *
 * Each stream:
 *   id, name, icon (bootstrap-icons), signals: [[regex, weight]...],
 *   skills: [...], types: [{id, label, cats:[...]}], bank: {cat: [question...]}
 * Every stream automatically also gets the shared types below (Mixed, HR, Scenario).
 */
(function (global) {
  'use strict';

  function R(s) { return new RegExp(s, 'i'); }

  var STREAMS = [
    {
      id: 'it_software', name: 'Software & IT', icon: 'bi-code-slash',
      signals: [[R('\\b(software|web|front.?end|back.?end|full.?stack|mobile app|android|ios)\\s+(developer|engineer)'), 6],
        [R('\\b(javascript|typescript|react|angular|node\\.?js|java|python|c\\+\\+|c#|golang|php|django|spring|kotlin|flutter)\\b'), 2],
        [R('\\b(devops|kubernetes|docker|aws|azure|gcp|ci/cd|microservices|rest api|graphql|git)\\b'), 2],
        [R('\\b(b\\.?tech|b\\.?e\\.?|bca|mca|m\\.?tech)\\b.*\\b(computer|information technology|it)\\b'), 4],
        [R('\\b(qa engineer|sdet|test automation|selenium|cyber ?security|network engineer|system administrator)\\b'), 4]],
      skills: ['JavaScript', 'TypeScript', 'Python', 'Java', 'C++', 'C#', 'Go', 'PHP', 'Kotlin', 'Swift', 'React', 'Angular', 'Vue', 'Next.js',
        'Node.js', 'Express', 'Django', 'Flask', 'Spring Boot', 'Laravel', 'Flutter', 'Android', 'HTML', 'CSS', 'Tailwind', 'Bootstrap', 'SQL',
        'MySQL', 'PostgreSQL', 'MongoDB', 'Redis', 'Firebase', 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Git', 'CI/CD', 'Jenkins', 'Linux',
        'REST API', 'GraphQL', 'Microservices', 'Selenium', 'Jest', 'Cypress', 'Postman', 'Jira', 'Agile', 'Scrum', 'System Design', 'Cyber Security',
        'Networking', 'WordPress', 'Salesforce', 'SAP'],
      types: [
        { id: 'technical', label: 'Technical (concepts + practical)', cats: ['core', 'practical'] },
        { id: 'coding', label: 'Coding & problem solving', cats: ['coding', 'practical'] },
        { id: 'system_design', label: 'System design & architecture', cats: ['design'] },
        { id: 'frontend', label: 'Frontend focus', cats: ['frontend'] },
        { id: 'backend', label: 'Backend & databases', cats: ['backend'] }
      ],
      bank: {
        core: ['Explain the difference between a process and a thread, and when you would use each.',
          'What happens, step by step, when you type a URL into a browser and press Enter?',
          'How do you decide between a SQL and a NoSQL database for a new feature?',
          'What is the difference between authentication and authorization? Give an example of each from an app you know.'],
        practical: ['A page in production suddenly became slow. How would you find the cause?',
          'How do you make sure the code you write is easy for someone else to maintain?',
          'Describe how you review a teammate\'s pull request. What do you look for first?'],
        coding: ['How would you find the first non-repeating character in a string? Talk through the complexity.',
          'How would you detect a cycle in a linked list?',
          'Given a list of meeting times, how would you find the minimum number of rooms needed?'],
        design: ['Design a URL shortener. What are the main components and how do they scale?',
          'How would you design a notification system that sends email, SMS and push messages?'],
        frontend: ['How do you keep a React page fast when it renders a very long list?',
          'Explain how the browser event loop handles a click handler that calls fetch().',
          'How do you make a web form accessible to screen-reader users?'],
        backend: ['How do you design a REST API endpoint so that retries do not create duplicate orders?',
          'When would you add an index to a database table, and what does it cost?',
          'How would you handle a database migration on a table with millions of rows without downtime?'],
        scenario: ['Your release broke a feature for some users on a Friday evening. What do you do in the first 30 minutes?',
          'A product manager asks for a feature by tomorrow that you think needs a week. How do you respond?']
      }
    },
    {
      id: 'data', name: 'Data & Analytics', icon: 'bi-bar-chart-line',
      signals: [[R('\\b(data|business|mis|reporting)\\s+(analyst|scientist|engineer)\\b'), 6],
        [R('\\b(power ?bi|tableau|looker|excel dashboards?|pivot tables?|vlookup|statistics|regression|pandas|numpy|scikit|machine learning|deep learning|etl)\\b'), 2],
        [R('\\b(sql)\\b'), 1]],
      skills: ['Excel', 'Advanced Excel', 'SQL', 'Python', 'R', 'Pandas', 'NumPy', 'Power BI', 'Tableau', 'Looker', 'Statistics', 'A/B Testing',
        'Machine Learning', 'Deep Learning', 'NLP', 'Data Visualization', 'ETL', 'Data Cleaning', 'Forecasting', 'Spark', 'BigQuery', 'Snowflake'],
      types: [
        { id: 'analytics', label: 'Analytics & SQL', cats: ['core', 'sql'] },
        { id: 'stats_ml', label: 'Statistics & machine learning', cats: ['stats'] },
        { id: 'case', label: 'Business case', cats: ['case'] }
      ],
      bank: {
        core: ['How do you check whether a dataset is clean enough to analyse? Walk me through your first steps.',
          'How would you explain a surprising drop in a weekly metric to a non-technical manager?'],
        sql: ['How would you find the second-highest salary in each department using SQL?',
          'Explain the difference between INNER JOIN, LEFT JOIN and a window function, with a use case for each.',
          'How would you find customers who bought in January but not in February?'],
        stats: ['What is a p-value, in plain words, and how could it mislead you?',
          'How do you tell whether a model is overfitting, and what would you do about it?',
          'When would you choose median over mean in a report?'],
        case: ['Sales in one region fell 15% last month. How would you investigate?',
          'How would you design a dashboard for a store manager who has two minutes a day to look at it?'],
        scenario: ['Two teams give you conflicting numbers for the same metric. How do you resolve it?']
      }
    },
    {
      id: 'mechanical', name: 'Mechanical Engineering', icon: 'bi-gear-wide-connected',
      signals: [[R('\\bmechanical\\b'), 6], [R('\\b(autocad|solidworks|catia|creo|ansys|nx cad|gd&t|cnc|vmc|lathe|machining|fabrication|welding)\\b'), 3],
        [R('\\b(thermodynamics|heat transfer|fluid mechanics|strength of materials|theory of machines|hvac|ic engines?|automobile|production engineer|maintenance engineer|tool design)\\b'), 3],
        [R('\\b(lean|six sigma|kaizen|5s|tpm|ppap|apqp|fmea)\\b'), 1]],
      skills: ['AutoCAD', 'SolidWorks', 'CATIA', 'Creo', 'NX', 'ANSYS', 'GD&T', 'CNC Programming', 'Machining', 'Welding', 'Sheet Metal',
        'Thermodynamics', 'Heat Transfer', 'Fluid Mechanics', 'Strength of Materials', 'HVAC', 'IC Engines', 'Production Planning',
        'Preventive Maintenance', 'Lean Manufacturing', 'Six Sigma', 'Kaizen', '5S', 'TPM', 'FMEA', 'PPAP', 'Quality Control', 'Root Cause Analysis'],
      types: [
        { id: 'core', label: 'Core mechanical (thermo, SOM, machines)', cats: ['core'] },
        { id: 'design', label: 'Design & CAD', cats: ['design'] },
        { id: 'manufacturing', label: 'Manufacturing & production', cats: ['manufacturing'] },
        { id: 'quality', label: 'Quality, maintenance & safety', cats: ['quality'] }
      ],
      bank: {
        core: ['Explain the difference between the Otto and Diesel cycles and why diesel engines are more efficient.',
          'What is the difference between stress and strain, and what does the stress–strain curve tell you about a material?',
          'How do conduction, convection and radiation differ? Give a real machine example of each.',
          'Why do we use a factor of safety in design, and how do you choose its value?'],
        design: ['How do you choose a material for a shaft that carries both bending and torsion?',
          'Explain GD&T flatness versus parallelism with a part you have drawn or seen.',
          'Walk me through how you would model and check a bracket in CAD before sending it for manufacturing.'],
        manufacturing: ['A CNC part is coming out of tolerance after every few pieces. What would you check?',
          'How do you choose between casting, forging and machining for a new part?',
          'How would you reduce cycle time on a machining line without buying new machines?'],
        quality: ['Explain FMEA and how you would use it on a new assembly line.',
          'A machine has had three breakdowns this month. How do you plan preventive maintenance for it?',
          'What safety checks do you do before starting work on a machine (lock-out/tag-out)?'],
        scenario: ['Production is behind target and the supervisor wants to skip a quality check. What do you do?']
      }
    },
    {
      id: 'civil', name: 'Civil & Construction', icon: 'bi-building',
      signals: [[R('\\bcivil\\b'), 6], [R('\\b(site engineer|structural|construction|quantity survey|billing engineer|surveying|highway|bridge|rcc|concrete|reinforcement|staad|etabs|revit|primavera|ms project)\\b'), 3],
        [R('\\b(boq|bbs|is ?456|mix design|soil|foundation|estimation|tender)\\b'), 2]],
      skills: ['AutoCAD', 'STAAD Pro', 'ETABS', 'Revit', 'Primavera', 'MS Project', 'Quantity Surveying', 'Estimation & Costing', 'BOQ', 'Bar Bending Schedule',
        'RCC Design', 'Concrete Technology', 'Mix Design', 'Surveying', 'Total Station', 'Soil Mechanics', 'Foundation Design', 'Site Execution',
        'Quality Control', 'Safety Management', 'Highway Engineering', 'Tendering', 'Billing'],
      types: [
        { id: 'structures', label: 'Structures & design', cats: ['structures'] },
        { id: 'site', label: 'Site execution & materials', cats: ['site'] },
        { id: 'qs', label: 'Estimation, billing & planning', cats: ['qs'] }
      ],
      bank: {
        structures: ['Why is steel placed at the bottom of a simply supported RCC beam?',
          'What is the difference between one-way and two-way slabs, and how do you decide which one you have?',
          'How do you choose the type of foundation for a building on soft soil?'],
        site: ['How do you check the quality of concrete on site before and after pouring?',
          'What is curing, why is it important, and for how long would you cure a slab?',
          'What checks do you do on reinforcement before allowing a concrete pour?'],
        qs: ['How do you prepare a bar bending schedule for a beam?',
          'The project is 10% over budget halfway through. How would you find where the money is going?',
          'How do you plan the sequence of activities for a G+3 building using MS Project or Primavera?'],
        scenario: ['A contractor wants to pour concrete in heavy rain to stay on schedule. What do you decide and why?']
      }
    },
    {
      id: 'electrical', name: 'Electrical & Electronics', icon: 'bi-lightning-charge',
      signals: [[R('\\b(electrical|electronics|eee|ece|e&tc|instrumentation)\\b'), 5],
        [R('\\b(plc|scada|hmi|vfd|switchgear|transformer|substation|power systems?|embedded|microcontroller|arduino|raspberry pi|pcb|vlsi|verilog|matlab|simulink)\\b'), 3]],
      skills: ['PLC', 'SCADA', 'HMI', 'VFD', 'Switchgear', 'Transformers', 'Power Systems', 'Electrical Design', 'Wiring', 'Panel Design', 'MATLAB', 'Simulink',
        'Embedded C', 'Microcontrollers', 'Arduino', 'Raspberry Pi', 'PCB Design', 'Altium', 'Verilog', 'VLSI', 'Instrumentation', 'Control Systems', 'IoT',
        'Electrical Safety', 'Testing & Commissioning'],
      types: [
        { id: 'power', label: 'Power & electrical systems', cats: ['power'] },
        { id: 'automation', label: 'Automation (PLC/SCADA)', cats: ['automation'] },
        { id: 'electronics', label: 'Electronics & embedded', cats: ['electronics'] }
      ],
      bank: {
        power: ['Why are transformers rated in kVA and not in kW?',
          'What is power factor, why does it matter to a factory, and how do you improve it?',
          'How do you select the right size of cable and circuit breaker for a motor?'],
        automation: ['Explain how a PLC scan cycle works.',
          'How would you troubleshoot a motor that trips its VFD every time it starts?',
          'How do you design an interlock so two conveyors can never run in the wrong order?'],
        electronics: ['What is the difference between a microcontroller and a microprocessor? When would you use each?',
          'How do you debounce a push button in hardware or software?',
          'What do you check first when a PCB you designed does not power up?'],
        scenario: ['A breaker keeps tripping in a running plant and production is waiting. What are your first steps, safely?']
      }
    },
    {
      id: 'physiotherapy', name: 'Physiotherapy & Rehabilitation', icon: 'bi-person-arms-up',
      signals: [[R('\\b(physiotherap\\w*|physical therap\\w*|bpt|mpt|b\\.?p\\.?t\\.?h?)\\b'), 8],
        [R('\\b(rehabilitation|musculoskeletal|orthopaedic|orthopedic|neuro ?rehab|sports injury|manual therapy|electrotherapy|tens|ultrasound therapy|exercise prescription|gait training|range of motion|rom)\\b'), 3]],
      skills: ['Musculoskeletal Assessment', 'Manual Therapy', 'Electrotherapy', 'TENS', 'IFT', 'Therapeutic Ultrasound', 'Exercise Prescription',
        'Neuro Rehabilitation', 'Orthopaedic Rehabilitation', 'Sports Injury Management', 'Cardiopulmonary Rehabilitation', 'Paediatric Physiotherapy',
        'Geriatric Care', 'Gait Training', 'Postural Correction', 'Dry Needling', 'Kinesio Taping', 'Patient Education', 'Home Exercise Programmes',
        'Post-operative Rehabilitation', 'Ergonomics'],
      types: [
        { id: 'clinical', label: 'Clinical knowledge', cats: ['clinical'] },
        { id: 'cases', label: 'Patient case scenarios', cats: ['cases'] },
        { id: 'modalities', label: 'Modalities & treatment planning', cats: ['modalities'] }
      ],
      bank: {
        clinical: ['How do you assess a patient who comes in with chronic low back pain?',
          'What is the difference between an upper motor neuron and a lower motor neuron lesion, and how does it change your treatment?',
          'How do you measure and record range of motion and muscle strength?'],
        cases: ['A patient is two weeks after an ACL reconstruction. What would your rehabilitation plan look like for the first six weeks?',
          'How would you manage a stroke patient with shoulder subluxation and a weak arm?',
          'An elderly patient keeps falling at home. How do you assess and treat fall risk?'],
        modalities: ['When would you use TENS versus IFT, and when would you avoid electrotherapy altogether?',
          'What are the contraindications for therapeutic ultrasound?',
          'How do you progress a home exercise programme so the patient keeps improving safely?'],
        scenario: ['A patient refuses exercises because they hurt. How do you handle it?',
          'A doctor\'s referral asks for a treatment you think is unsafe for this patient. What do you do?']
      }
    },
    {
      id: 'nursing', name: 'Nursing', icon: 'bi-heart-pulse',
      signals: [[R('\\b(nurs(e|ing)|gnm|anm|b\\.?sc\\.? nursing|staff nurse|icu nurse|ward nurse|registered nurse)\\b'), 8],
        [R('\\b(patient care|vital signs|medication administration|iv cannulation|wound care|bls|acls|triage|infection control)\\b'), 3]],
      skills: ['Patient Care', 'Vital Signs Monitoring', 'Medication Administration', 'IV Cannulation', 'Wound Care', 'BLS', 'ACLS', 'Triage', 'Infection Control',
        'ICU Care', 'Ventilator Care', 'Patient Documentation', 'Catheterisation', 'Patient Education', 'Emergency Care', 'Paediatric Nursing', 'Operation Theatre'],
      types: [
        { id: 'clinical', label: 'Clinical nursing', cats: ['clinical'] },
        { id: 'emergency', label: 'Emergency & critical care', cats: ['emergency'] }
      ],
      bank: {
        clinical: ['What are the "rights" of medication administration, and how do you apply them on a busy shift?',
          'How do you prevent pressure sores in a bed-ridden patient?',
          'What steps do you follow to prevent a hospital-acquired infection when inserting an IV cannula?'],
        emergency: ['A patient suddenly becomes unresponsive. What do you do in the first two minutes?',
          'How do you triage three patients who arrive at the same time?',
          'What signs tell you a patient is going into shock?'],
        scenario: ['You notice a colleague made a medication error. What do you do?',
          'A family member is angry and shouting at the nursing station. How do you handle it?']
      }
    },
    {
      id: 'medical', name: 'Medicine & Healthcare', icon: 'bi-hospital',
      signals: [[R('\\b(mbbs|md|ms ortho|bds|bams|bhms|medical officer|resident doctor|junior resident|physician|surgeon|dentist|dental)\\b'), 7],
        [R('\\b(clinical rotation|internship in (medicine|surgery)|opd|ipd|diagnosis|patient management)\\b'), 2]],
      skills: ['Clinical Examination', 'Diagnosis', 'Patient Management', 'Emergency Medicine', 'OPD Management', 'Prescribing', 'Minor Procedures',
        'Suturing', 'BLS', 'ACLS', 'Medical Documentation', 'Counselling', 'Infection Control', 'Dental Procedures', 'Radiology Interpretation'],
      types: [
        { id: 'clinical', label: 'Clinical knowledge', cats: ['clinical'] },
        { id: 'cases', label: 'Case discussions', cats: ['cases'] }
      ],
      bank: {
        clinical: ['How do you approach a patient who comes to OPD with fever for five days?',
          'What are the red-flag symptoms in a patient with headache?',
          'How do you decide whether chest pain needs immediate referral?'],
        cases: ['A diabetic patient comes with a non-healing foot ulcer. How do you manage it?',
          'How would you manage a child with moderate dehydration from diarrhoea?'],
        scenario: ['A patient\'s relatives demand antibiotics that are not indicated. How do you respond?']
      }
    },
    {
      id: 'pharmacy', name: 'Pharmacy & Life Sciences', icon: 'bi-capsule',
      signals: [[R('\\b(b\\.?pharm|m\\.?pharm|d\\.?pharm|pharmacist|pharmaceutical|pharmacovigilance|clinical research|regulatory affairs|biotech\\w*|microbiolog\\w*)\\b'), 7],
        [R('\\b(gmp|glp|hplc|gc|qa/qc|formulation|drug safety|sop|validation|dissolution)\\b'), 3]],
      skills: ['GMP', 'GLP', 'HPLC', 'GC', 'UV Spectroscopy', 'Formulation Development', 'Quality Assurance', 'Quality Control', 'Pharmacovigilance',
        'Clinical Research', 'Regulatory Affairs', 'Documentation', 'SOP Writing', 'Validation', 'Microbiology', 'Dispensing', 'Drug Interactions'],
      types: [
        { id: 'core', label: 'Pharma core concepts', cats: ['core'] },
        { id: 'qa', label: 'QA / QC & regulatory', cats: ['qa'] }
      ],
      bank: {
        core: ['What is bioavailability, and what factors change it for an oral tablet?',
          'How do you check a prescription for dangerous drug interactions?',
          'Explain the difference between a generic and a branded drug from a regulatory point of view.'],
        qa: ['What is the difference between QA and QC in a pharma plant?',
          'An HPLC result is out of specification. What is the investigation process?',
          'What are the main GMP requirements for documentation?'],
        scenario: ['A batch is ready to ship but one record is missing a signature. What do you do?']
      }
    },
    {
      id: 'finance', name: 'Finance, Accounting & Banking', icon: 'bi-cash-coin',
      signals: [[R('\\b(chartered accountant|\\bca\\b|cma|cfa|acca|accountant|accounts executive|auditor|audit|taxation|gst|tds|financial analyst|investment banking|credit analyst|bank(ing)?|relationship manager|loan officer|insurance)\\b'), 5],
        [R('\\b(tally|sap fico|quickbooks|zoho books|balance sheet|p&l|reconciliation|ifrs|ind as|financial modell?ing|valuation|kyc|aml)\\b'), 3],
        [R('\\b(b\\.?com|m\\.?com|bba finance|mba finance)\\b'), 3]],
      skills: ['Tally', 'SAP FICO', 'QuickBooks', 'Zoho Books', 'Advanced Excel', 'GST', 'TDS', 'Income Tax', 'Bookkeeping', 'Bank Reconciliation',
        'Accounts Payable', 'Accounts Receivable', 'Financial Reporting', 'Audit', 'Ind AS', 'IFRS', 'Financial Modelling', 'Valuation', 'Budgeting',
        'Forecasting', 'Credit Analysis', 'KYC', 'AML', 'Loan Processing', 'Cash Management', 'MIS Reporting'],
      types: [
        { id: 'accounting', label: 'Accounting & tax', cats: ['accounting'] },
        { id: 'analysis', label: 'Financial analysis', cats: ['analysis'] },
        { id: 'banking', label: 'Banking & credit', cats: ['banking'] }
      ],
      bank: {
        accounting: ['Walk me through how a sale on credit affects the three financial statements.',
          'How do you do a bank reconciliation, and what usually causes differences?',
          'Explain input tax credit under GST with a simple example.'],
        analysis: ['How would you judge whether a company can pay its short-term debts?',
          'Explain how you would build a simple three-year revenue forecast.',
          'What is working capital, and how can a company improve it?'],
        banking: ['How do you assess whether to approve a small business loan?',
          'What are KYC and AML, and why do banks take them so seriously?'],
        scenario: ['Month-end close is tomorrow and the accounts do not tally. What do you do?',
          'Your manager asks you to book an expense in a way you think is wrong. How do you handle it?']
      }
    },
    {
      id: 'sales_marketing', name: 'Sales & Marketing', icon: 'bi-megaphone',
      signals: [[R('\\b(sales|business development|bde|marketing|digital marketing|seo|sem|social media|brand manager|account manager|key account|territory|channel sales|inside sales|lead generation)\\b'), 5],
        [R('\\b(google ads|meta ads|facebook ads|hubspot|crm|salesforce|cold calling|negotiation|targets? achieved|quota)\\b'), 2]],
      skills: ['B2B Sales', 'B2C Sales', 'Lead Generation', 'Cold Calling', 'Negotiation', 'Key Account Management', 'CRM', 'Salesforce', 'HubSpot',
        'Digital Marketing', 'SEO', 'SEM', 'Google Ads', 'Meta Ads', 'Social Media Marketing', 'Content Marketing', 'Email Marketing',
        'Market Research', 'Brand Management', 'Google Analytics', 'Campaign Management', 'Channel Sales', 'Retail Sales'],
      types: [
        { id: 'sales', label: 'Sales skills & role-play', cats: ['sales'] },
        { id: 'marketing', label: 'Marketing & digital', cats: ['marketing'] }
      ],
      bank: {
        sales: ['Sell me this pen — then tell me why you chose that approach.',
          'How do you handle a customer who says "your price is too high"?',
          'Walk me through how you plan a month to hit your sales target.'],
        marketing: ['How would you plan a launch campaign with a small budget for a new product?',
          'Which metrics would you track to know if a digital campaign is working?',
          'How do you decide which social media platform to focus on?'],
        scenario: ['You are 40% behind target with one week left. What do you do?',
          'A big client is about to leave for a competitor. How do you try to keep them?']
      }
    },
    {
      id: 'hr', name: 'Human Resources', icon: 'bi-people',
      signals: [[R('\\b(human resources?|\\bhr\\b|hrbp|recruiter|talent acquisition|payroll|employee relations|hr generalist|hr executive|l&d)\\b'), 6],
        [R('\\b(onboarding|performance appraisal|statutory compliance|pf|esic|labour law|hrms|darwinbox|naukri)\\b'), 2]],
      skills: ['Recruitment', 'Talent Acquisition', 'Onboarding', 'Payroll', 'Statutory Compliance', 'PF', 'ESIC', 'Labour Law', 'Employee Engagement',
        'Performance Management', 'HRMS', 'Employee Relations', 'Grievance Handling', 'Training & Development', 'Exit Interviews', 'HR Policies', 'HR Analytics'],
      types: [
        { id: 'recruitment', label: 'Recruitment', cats: ['recruitment'] },
        { id: 'operations', label: 'HR operations & compliance', cats: ['operations'] },
        { id: 'er', label: 'Employee relations', cats: ['er'] }
      ],
      bank: {
        recruitment: ['How do you fill an urgent position when there are very few good applicants?',
          'How do you check that a candidate\'s resume claims are true?',
          'Which hiring metrics do you track, and why?'],
        operations: ['What statutory deductions are made from an Indian employee\'s salary, and who pays what?',
          'How would you run an annual appraisal process for 200 employees?'],
        er: ['An employee complains that their manager is treating them unfairly. What do you do?',
          'Attrition in one team is very high. How would you find out why?'],
        scenario: ['A manager wants to fire someone immediately after one mistake. How do you advise them?']
      }
    },
    {
      id: 'teaching', name: 'Teaching & Education', icon: 'bi-mortarboard',
      signals: [[R('\\b(teacher|lecturer|professor|faculty|tutor|educator|b\\.?ed|m\\.?ed|ctet|school teacher|classroom|curriculum)\\b'), 5],
        [R('\\b(lesson plan\\w*|pedagogy|cbse|icse|student engagement|instructional design|teaching)\\b'), 3]],
      skills: ['Lesson Planning', 'Classroom Management', 'Curriculum Design', 'Student Assessment', 'Pedagogy', 'Differentiated Instruction',
        'Educational Technology', 'Google Classroom', 'Smart Board', 'Parent Communication', 'Student Counselling', 'Instructional Design', 'Corporate Training'],
      types: [
        { id: 'pedagogy', label: 'Teaching method & subject', cats: ['pedagogy'] },
        { id: 'classroom', label: 'Classroom management', cats: ['classroom'] },
        { id: 'demo', label: 'Demo lesson questions', cats: ['demo'] }
      ],
      bank: {
        pedagogy: ['How do you plan a lesson so that both weak and strong students learn something?',
          'How do you check that students actually understood a topic, not just memorised it?',
          'How do you use technology in your classes without it becoming a distraction?'],
        classroom: ['A student keeps disrupting the class. What do you do?',
          'How do you keep a class engaged in the last period of the day?'],
        demo: ['Explain a basic concept from your subject to me as if I were a 12-year-old.',
          'How would you start the first class of a new academic year?'],
        scenario: ['A parent says you are unfair to their child in grading. How do you handle the meeting?']
      }
    },
    {
      id: 'legal', name: 'Law & Legal', icon: 'bi-bank',
      signals: [[R('\\b(llb|ll\\.?m|advocate|lawyer|legal (associate|counsel|advisor|executive)|law firm|litigation|corporate law|bar council)\\b'), 7],
        [R('\\b(contract drafting|due diligence|legal research|compliance|arbitration|ipr|intellectual property)\\b'), 3]],
      skills: ['Legal Research', 'Contract Drafting', 'Contract Review', 'Litigation', 'Due Diligence', 'Corporate Law', 'Compliance', 'Arbitration',
        'Intellectual Property', 'Labour Law', 'Legal Drafting', 'Manupatra', 'SCC Online', 'Client Counselling'],
      types: [
        { id: 'legal_core', label: 'Legal knowledge & drafting', cats: ['core'] },
        { id: 'practice', label: 'Practice & client handling', cats: ['practice'] }
      ],
      bank: {
        core: ['What are the essential elements of a valid contract under the Indian Contract Act?',
          'What clauses do you check first when reviewing a vendor agreement?',
          'Explain the difference between arbitration and litigation and when you would recommend each.'],
        practice: ['How do you research a legal question you have never handled before?',
          'How do you explain a legal risk to a business client who is not a lawyer?'],
        scenario: ['A client asks you to word a clause in a way that hides a material risk from the other party. What do you do?']
      }
    },
    {
      id: 'design', name: 'Design (Graphic, UI/UX, Interior)', icon: 'bi-palette',
      signals: [[R('\\b(graphic designer|ui ?/?ux|ux designer|product designer|visual designer|interior designer|fashion designer|illustrator|animator|motion designer)\\b'), 7],
        [R('\\b(figma|adobe xd|photoshop|illustrator|indesign|after effects|premiere pro|sketchup|3ds max|v-ray|blender|coreldraw|canva|wireframes?|prototyp\\w*|user research)\\b'), 3]],
      skills: ['Figma', 'Adobe XD', 'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro', 'CorelDRAW', 'Canva', 'SketchUp', '3ds Max',
        'Blender', 'Typography', 'Branding', 'Wireframing', 'Prototyping', 'User Research', 'Usability Testing', 'Design Systems', 'Space Planning'],
      types: [
        { id: 'portfolio', label: 'Portfolio & process', cats: ['portfolio'] },
        { id: 'principles', label: 'Design principles & critique', cats: ['principles'] }
      ],
      bank: {
        portfolio: ['Pick one project from your portfolio and walk me through your process from brief to final design.',
          'Show me a design decision you changed after feedback. What did you learn?'],
        principles: ['How do you create visual hierarchy on a crowded page?',
          'How do you make sure a design works for people with poor eyesight or colour blindness?',
          'What would you improve in an app you use every day, and why?'],
        scenario: ['A client keeps asking to "make the logo bigger". How do you handle it?']
      }
    },
    {
      id: 'hospitality', name: 'Hospitality, Hotel & Tourism', icon: 'bi-cup-hot',
      signals: [[R('\\b(hotel management|hospitality|front office|food (and|&) beverage|f&b|housekeeping|chef|culinary|kitchen|guest relations|travel agent|tourism|cabin crew|air hostess|flight attendant)\\b'), 6],
        [R('\\b(opera pms|fidelio|haccp|banquet|room service|reservation)\\b'), 3]],
      skills: ['Guest Relations', 'Front Office Operations', 'Opera PMS', 'Reservations', 'Housekeeping', 'Food & Beverage Service', 'Food Production',
        'HACCP', 'Food Safety', 'Banquet Operations', 'Complaint Handling', 'Upselling', 'Travel Booking', 'Inflight Service', 'Grooming'],
      types: [
        { id: 'operations', label: 'Hotel operations', cats: ['operations'] },
        { id: 'guest', label: 'Guest service situations', cats: ['guest'] }
      ],
      bank: {
        operations: ['Walk me through a guest check-in from arrival to the room.',
          'What are the key food safety rules in a hotel kitchen?',
          'How do you manage housekeeping when the hotel is 100% occupied with early check-ins?'],
        guest: ['A guest complains loudly at reception that their room is dirty. What do you do?',
          'How would you upsell a room upgrade without sounding pushy?'],
        scenario: ['A VIP guest arrives and their booking is missing from the system. What do you do?']
      }
    },
    {
      id: 'supply_chain', name: 'Logistics, Supply Chain & Operations', icon: 'bi-truck',
      signals: [[R('\\b(supply chain|logistics|procurement|purchase executive|purchasing|warehouse|inventory|store keeper|operations executive|vendor management|import|export|shipping)\\b'), 6],
        [R('\\b(sap mm|erp|wms|fifo|abc analysis|eoq|freight|incoterms|customs clearance)\\b'), 3]],
      skills: ['Procurement', 'Vendor Management', 'Inventory Management', 'Warehouse Management', 'SAP MM', 'ERP', 'WMS', 'Demand Planning',
        'Logistics Planning', 'Freight Management', 'Import Export', 'Incoterms', 'Customs Clearance', 'Negotiation', 'Cost Reduction', 'FIFO', 'ABC Analysis'],
      types: [
        { id: 'procurement', label: 'Procurement & vendors', cats: ['procurement'] },
        { id: 'inventory', label: 'Inventory & warehouse', cats: ['inventory'] }
      ],
      bank: {
        procurement: ['How do you select and evaluate a new supplier?',
          'How would you negotiate a price reduction with a supplier you depend on?',
          'Explain two Incoterms you have used and who bears the risk in each.'],
        inventory: ['How do you decide reorder levels for fast- and slow-moving items?',
          'Physical stock does not match the system. How do you investigate?',
          'How would you reduce dead stock in a warehouse?'],
        scenario: ['A critical supplier will be late by two weeks and the plant will stop. What do you do?']
      }
    },
    {
      id: 'customer_service', name: 'Customer Support & BPO', icon: 'bi-headset',
      signals: [[R('\\b(customer (service|support|care)|call cent(er|re)|bpo|kpo|voice process|non-voice|chat support|technical support|helpdesk|telecaller)\\b'), 6],
        [R('\\b(aht|csat|nps|fcr|zendesk|freshdesk|escalation)\\b'), 3]],
      skills: ['Customer Handling', 'Communication', 'Complaint Resolution', 'Zendesk', 'Freshdesk', 'CRM', 'Email Support', 'Chat Support', 'Voice Process',
        'Escalation Handling', 'Active Listening', 'CSAT', 'AHT', 'Typing Speed', 'Product Knowledge'],
      types: [
        { id: 'service', label: 'Customer handling', cats: ['service'] },
        { id: 'roleplay', label: 'Call / chat role-play', cats: ['roleplay'] }
      ],
      bank: {
        service: ['What does good customer service mean to you? Give an example you delivered.',
          'How do you balance keeping calls short (AHT) with solving the customer\'s problem?'],
        roleplay: ['I am a customer who has been charged twice for one order and I am angry. Please handle my call.',
          'A customer asks for a refund that our policy does not allow. What do you say?'],
        scenario: ['You do not know the answer to a customer\'s question. What do you do?']
      }
    },
    {
      id: 'management', name: 'Business, Management & Consulting', icon: 'bi-briefcase',
      signals: [[R('\\b(mba|pgdm|bba|business analyst|management trainee|project manager|product manager|operations manager|consultant|strategy|program manager|team lead)\\b'), 4],
        [R('\\b(stakeholder management|okrs?|kpis?|pmp|prince2|go-to-market|p&l ownership|market sizing)\\b'), 2]],
      skills: ['Project Management', 'Stakeholder Management', 'Business Analysis', 'Requirement Gathering', 'Strategy', 'Market Research',
        'Team Leadership', 'Budgeting', 'KPIs', 'OKRs', 'PMP', 'Agile', 'Process Improvement', 'Presentation Skills', 'Product Management', 'Excel', 'PowerPoint'],
      types: [
        { id: 'case', label: 'Business case & guesstimate', cats: ['case'] },
        { id: 'leadership', label: 'Leadership & projects', cats: ['leadership'] }
      ],
      bank: {
        case: ['Estimate how many cups of tea are sold in your city every day. Walk me through your logic.',
          'A company\'s profits fell even though revenue grew. How would you find out why?',
          'Should a mid-size retailer start selling online? How would you decide?'],
        leadership: ['How do you get a team to commit to a deadline they think is unrealistic?',
          'Tell me how you would run a project where two stakeholders want opposite things.'],
        scenario: ['Your project is late and over budget. What do you tell senior management?']
      }
    },
    {
      id: 'chemical', name: 'Chemical & Process Engineering', icon: 'bi-droplet-half',
      signals: [[R('\\b(chemical engineer\\w*|process engineer|petroleum|refinery|petrochemical|plant operations|unit operations|mass transfer|reaction engineering)\\b'), 6],
        [R('\\b(aspen|hysys|p&id|hazop|distillation|heat exchanger|reactor)\\b'), 3]],
      skills: ['Process Design', 'Aspen Plus', 'HYSYS', 'P&ID', 'HAZOP', 'Mass Transfer', 'Heat Transfer', 'Distillation', 'Reaction Engineering',
        'Process Safety', 'Plant Operations', 'Process Optimisation', 'Water Treatment', 'Instrumentation'],
      types: [{ id: 'process', label: 'Process & plant', cats: ['process'] }],
      bank: {
        process: ['How does a distillation column separate components, and what affects its efficiency?',
          'What is a HAZOP study and how is it carried out?',
          'Heat exchanger outlet temperature is dropping over weeks. What could be the cause?'],
        scenario: ['You see a pressure reading rising above the safe limit during your shift. What do you do?']
      }
    },
    {
      id: 'agriculture', name: 'Agriculture & Food Technology', icon: 'bi-flower1',
      signals: [[R('\\b(agricultur\\w*|agronom\\w*|horticultur\\w*|b\\.?sc\\.? agri|food technolog\\w*|dairy|veterinary|fisheries|soil science|crop)\\b'), 6]],
      skills: ['Crop Management', 'Soil Testing', 'Irrigation', 'Pest Management', 'Seed Production', 'Farm Machinery', 'Agri Sales', 'Food Processing',
        'Food Safety', 'HACCP', 'Quality Control', 'Dairy Technology', 'Extension Services'],
      types: [{ id: 'agri_core', label: 'Agri / food core', cats: ['core'] }],
      bank: {
        core: ['How would you advise a farmer whose crop yield has dropped for two seasons?',
          'What is integrated pest management and why is it better than heavy pesticide use?',
          'How do you ensure food safety in a processing unit?'],
        scenario: ['A farmer does not trust a new seed variety you are recommending. How do you convince them?']
      }
    },
    {
      id: 'government', name: 'Government & Civil Services', icon: 'bi-bank2',
      signals: [[R('(tah?sildar|tehsildar|naib tahsildar|deputy collector|district collector|collector|\\bsdm\\b|\\bsdo\\b|\\bbdo\\b|block development officer|talathi|patwari|gram ?sevak|revenue officer|mamlatdar|circle officer)'), 8],
        [R('(\\bmpsc\\b|\\bupsc\\b|\\bias\\b|\\bips\\b|civil services|public administration|rajyaseva|state service|government officer|govt\\.? officer|police sub.?inspector|\\bpsi\\b|\\bsti\\b|section officer|\\bssc cgl\\b|gazetted)'), 6],
        [R('(तहसीलदार|तहसिलदार|नायब तहसीलदार|जिल्हाधिकारी|उपजिल्हाधिकारी|तलाठी|पटवारी|ग्रामसेवक|गटविकास अधिकारी|कलेक्टर|राज्यसेवा|लोकसेवा)'), 8]],
      skills: ['Revenue Administration', 'Land Records', 'Disaster Management', 'Public Administration', 'RTI Act', 'Law and Order', 'Scheme Implementation',
        'Public Grievance Redressal', 'E-Governance', 'Election Duties', 'Indian Constitution', 'Maharashtra Land Revenue Code', 'Drafting', 'Team Management'],
      types: [
        { id: 'admin', label: 'Administration & duties', cats: ['admin'] },
        { id: 'law', label: 'Laws, rules & powers', cats: ['law'] },
        { id: 'current', label: 'Governance & current affairs', cats: ['current'] }
      ],
      bank: {
        admin: [
          { en: 'What are the main duties of a Tahsildar in a taluka, and which of them do you think is the most important?',
            hi: 'एक तहसील में तहसीलदार के मुख्य कर्तव्य क्या हैं, और आपके अनुसार इनमें सबसे महत्वपूर्ण कौन सा है?',
            mr: 'तालुक्यात तहसीलदाराची मुख्य कर्तव्ये कोणती आहेत, आणि त्यापैकी सर्वात महत्त्वाचे कोणते असे तुम्हाला वाटते?' },
          { en: 'How are land records such as the 7/12 extract maintained, and how would you settle a dispute over a mutation entry?',
            hi: 'खसरा-खतौनी जैसे भूमि अभिलेख कैसे रखे जाते हैं, और नामांतरण (म्यूटेशन) से जुड़े विवाद को आप कैसे सुलझाएँगे?',
            mr: 'सातबारा उताऱ्यासारखे जमिनीचे अभिलेख कसे ठेवले जातात, आणि फेरफार नोंदीवरील वाद तुम्ही कसा सोडवाल?' },
          { en: 'How would you make sure a government welfare scheme reaches the right beneficiaries in your taluka?',
            hi: 'आप कैसे सुनिश्चित करेंगे कि किसी सरकारी कल्याण योजना का लाभ आपकी तहसील में सही लाभार्थियों तक पहुँचे?',
            mr: 'एखाद्या शासकीय कल्याणकारी योजनेचा लाभ तुमच्या तालुक्यातील योग्य लाभार्थ्यांपर्यंत पोहोचेल याची खात्री तुम्ही कशी कराल?' },
          { en: 'What is the role of the revenue department in disaster management, for example during floods?',
            hi: 'आपदा प्रबंधन में, उदाहरण के लिए बाढ़ के समय, राजस्व विभाग की क्या भूमिका होती है?',
            mr: 'आपत्ती व्यवस्थापनात, उदाहरणार्थ पुराच्या वेळी, महसूल विभागाची भूमिका काय असते?' }
        ],
        law: [
          { en: 'What is the Right to Information Act, and how would you handle an RTI application received by your office?',
            hi: 'सूचना का अधिकार अधिनियम क्या है, और आपके कार्यालय में आए आरटीआई आवेदन को आप कैसे निपटाएँगे?',
            mr: 'माहितीचा अधिकार कायदा काय आहे, आणि तुमच्या कार्यालयात आलेला माहिती अधिकार अर्ज तुम्ही कसा हाताळाल?' },
          { en: 'As an Executive Magistrate, what powers do you have to maintain law and order, and when would you use them?',
            hi: 'कार्यकारी दंडाधिकारी के रूप में कानून-व्यवस्था बनाए रखने के लिए आपके पास कौन से अधिकार होते हैं, और आप उनका उपयोग कब करेंगे?',
            mr: 'कार्यकारी दंडाधिकारी म्हणून कायदा व सुव्यवस्था राखण्यासाठी तुमच्याकडे कोणते अधिकार असतात, आणि ते तुम्ही कधी वापराल?' },
          { en: 'Illegal sand mining is reported in a river in your area. What action will you take under the law?',
            hi: 'आपके क्षेत्र की एक नदी में अवैध रेत खनन की शिकायत आई है। कानून के तहत आप क्या कार्रवाई करेंगे?',
            mr: 'तुमच्या भागातील नदीत अवैध वाळू उपसा होत असल्याची तक्रार आली आहे. कायद्यानुसार तुम्ही कोणती कारवाई कराल?' }
        ],
        current: [
          { en: 'Which recent government scheme has helped rural people the most, in your opinion, and why?',
            hi: 'आपकी राय में हाल की किस सरकारी योजना ने ग्रामीण लोगों की सबसे अधिक मदद की है, और क्यों?',
            mr: 'तुमच्या मते अलीकडच्या कोणत्या शासकीय योजनेमुळे ग्रामीण लोकांना सर्वाधिक मदत झाली आहे, आणि का?' },
          { en: 'How can online services and e-governance reduce delays and corruption in a tahsil office?',
            hi: 'ऑनलाइन सेवाएँ और ई-गवर्नेंस तहसील कार्यालय में देरी और भ्रष्टाचार को कैसे कम कर सकते हैं?',
            mr: 'ऑनलाइन सेवा आणि ई-प्रशासनामुळे तहसील कार्यालयातील विलंब आणि भ्रष्टाचार कसा कमी होऊ शकतो?' }
        ],
        scenario: [
          { en: 'A farmer comes to your office angry because his crop-loss compensation has not arrived. What will you do?',
            hi: 'एक किसान गुस्से में आपके कार्यालय आता है क्योंकि उसे फसल नुकसान का मुआवज़ा नहीं मिला है। आप क्या करेंगे?',
            mr: 'पीक नुकसानीची भरपाई न मिळाल्यामुळे एक शेतकरी रागाने तुमच्या कार्यालयात येतो. तुम्ही काय कराल?' },
          { en: 'A local leader pressures you to issue a certificate that does not meet the rules. How will you respond?',
            hi: 'एक स्थानीय नेता आप पर नियमों के विरुद्ध प्रमाणपत्र जारी करने का दबाव डालता है। आप कैसे जवाब देंगे?',
            mr: 'एक स्थानिक नेता नियमांत न बसणारा दाखला देण्यासाठी तुमच्यावर दबाव आणतो. तुम्ही कसा प्रतिसाद द्याल?' },
          { en: 'Heavy rain is forecast and villages near the river may flood. What will you do in the next 24 hours?',
            hi: 'भारी बारिश का पूर्वानुमान है और नदी किनारे के गाँवों में बाढ़ आ सकती है। अगले 24 घंटों में आप क्या करेंगे?',
            mr: 'मुसळधार पावसाचा इशारा आहे आणि नदीकाठच्या गावांना पुराचा धोका आहे. पुढील २४ तासांत तुम्ही काय कराल?' }
        ]
      }
    },
    {
      id: 'general', name: 'Other / General', icon: 'bi-stars',
      signals: [],
      skills: ['Communication', 'Teamwork', 'Problem Solving', 'Time Management', 'MS Office', 'Excel', 'Leadership', 'Customer Handling'],
      types: [{ id: 'general', label: 'General role questions', cats: ['core'] }],
      bank: {
        core: ['What does a typical day in this role look like to you, and which parts are you best at?',
          'Which skill from your background will help you most in this job, and how have you used it?',
          'How do you learn a new task quickly when you start a job?'],
        scenario: ['You have three urgent tasks from three different people. How do you decide what to do first?']
      }
    }
  ];

  // Types every stream gets
  var SHARED_TYPES = [
    { id: 'mixed', label: 'Full interview (role + HR)', cats: ['*'], shared: true },
    { id: 'hr', label: 'HR / Behavioural', cats: [], shared: true },
    { id: 'scenario', label: 'Situational / scenario-based', cats: ['scenario'], shared: true }
  ];

  var SOFT_SKILLS = ['Communication', 'Leadership', 'Teamwork', 'Problem Solving', 'Time Management', 'Collaboration', 'Mentoring',
    'Presentation', 'Negotiation', 'Customer Handling', 'Adaptability', 'Critical Thinking', 'Attention to Detail', 'Decision Making'];

  var BY_ID = {};
  STREAMS.forEach(function (s) { BY_ID[s.id] = s; });

  function get(id) { return BY_ID[id] || BY_ID.general; }

  /**
   * Score text against every stream. Title-like inputs (current role, target position,
   * degree) carry more weight than the full body text.
   * @param {{title?:string, degree?:string, text?:string}} input
   * @returns {{id:string, name:string, confidence:number, ranked:Array}}
   */
  function detect(input) {
    input = input || {};
    var title = String(input.title || '');
    var degree = String(input.degree || '');
    var body = String(input.text || '').slice(0, 40000);
    var ranked = STREAMS.filter(function (s) { return s.signals.length; }).map(function (s) {
      var score = 0;
      s.signals.forEach(function (sig) {
        var re = sig[0], w = sig[1];
        if (title && re.test(title)) score += w * 3;
        if (degree && re.test(degree)) score += w * 2;
        if (body) {
          var g = new RegExp(re.source, 'gi');
          var m = body.match(g);
          if (m) score += w * Math.min(4, m.length);
        }
      });
      return { id: s.id, name: s.name, score: score };
    }).sort(function (a, b) { return b.score - a.score; });

    var top = ranked[0], second = ranked[1] || { score: 0 };
    if (!top || top.score < 6) return { id: 'general', name: BY_ID.general.name, confidence: 0, ranked: ranked.slice(0, 4) };
    var confidence = Math.max(0.3, Math.min(1, (top.score - second.score) / Math.max(10, top.score)));
    return { id: top.id, name: top.name, confidence: Math.round(confidence * 100) / 100, ranked: ranked.slice(0, 4) };
  }

  /** Detect from a parsed resume object (+ optional job) */
  function detectFromProfile(resume, job) {
    resume = resume || {};
    job = job || {};
    var title = [job.position || job.title || '', resume.currentRole || resume.headline || ''].join(' | ');
    var degree = (resume.education || []).map(function (e) { return [e.degree, e.field].filter(Boolean).join(' '); }).join(' | ');
    var skills = [];
    var sk = resume.skills || {};
    Object.keys(sk).forEach(function (k) { if (Array.isArray(sk[k])) skills = skills.concat(sk[k]); });
    var text = [resume.rawText || resume.rawTextPreview || '', skills.join(', '),
      (resume.experience || []).map(function (e) { return [e.role, e.company, (e.responsibilities || []).join(' ')].join(' '); }).join(' '),
      job.description || job.raw_text || ''].join('\n');
    return detect({ title: title, degree: degree, text: text });
  }

  function typesFor(id) {
    var s = get(id);
    return SHARED_TYPES.slice(0, 1).concat(s.types).concat(SHARED_TYPES.slice(1));
  }

  function typeById(streamId, typeId) {
    var list = typesFor(streamId);
    for (var i = 0; i < list.length; i++) if (list[i].id === typeId) return list[i];
    return list[0];
  }

  /** Skill lexicon across all streams (for the resume parser) */
  function allSkills() {
    var seen = {}, out = [];
    STREAMS.forEach(function (s) {
      s.skills.forEach(function (k) { var key = k.toLowerCase(); if (!seen[key]) { seen[key] = 1; out.push(k); } });
    });
    return out;
  }

  /** Bank questions for a stream + interview type */
  /** Bank questions for a stream + type. Entries are English strings or {en, hi, mr, …}. */
  function bankFor(streamId, typeId, lang) {
    var s = get(streamId);
    var t = typeById(streamId, typeId);
    var out = [];
    lang = lang || 'en';
    var cats = t.cats.indexOf('*') >= 0 ? Object.keys(s.bank) : t.cats;
    cats.forEach(function (c) {
      (s.bank[c] || []).forEach(function (q) {
        var text = typeof q === 'string' ? (lang === 'en' ? q : null) : (q[lang] || null);
        if (!text) return;                                  // not available in this language
        out.push({ question: text, en: typeof q === 'string' ? q : q.en, cat: c, lang: lang, type: c === 'scenario' ? 'scenario' : 'technical' });
      });
    });
    return out;
  }

  global.Streams = {
    list: STREAMS.map(function (s) { return { id: s.id, name: s.name, icon: s.icon }; }),
    get: get,
    detect: detect,
    detectFromProfile: detectFromProfile,
    typesFor: typesFor,
    typeById: typeById,
    allSkills: allSkills,
    softSkills: SOFT_SKILLS.slice(),
    bankFor: bankFor
  };
})(typeof window !== 'undefined' ? window : globalThis);
