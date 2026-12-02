"""Invented COD-confirmation calls in Hindi/English. Brands, people and addresses are made up.
Each call: id, split (dev/test), truth (what should happen to the order), note (why it's hard), transcript.
Decisions: ship | cancel | update_address | convert_prepaid | call_back | human
"""
CALLS = [
# ---------------- dev ----------------
dict(id="d01", split="dev", truth="ship", note="clean yes",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Pooja Sharma ji se ho rahi hai?
user: Haan, bol rahi hoon.
assistant: Pooja ji, aapne kal Kumkumadi face oil ka order kiya tha, 899 rupaye, cash on delivery. Kya main is order ko confirm kar doon?
user: Haan haan, confirm kar do.
assistant: Delivery address hai flat 304, Sai Residency, Kondapur, Hyderabad 500084. Yeh sahi hai?
user: Haan sahi hai.
assistant: Dhanyavaad Pooja ji. Aapka order 3 se 4 din mein pahunch jayega.
user: Theek hai, thank you."""),
dict(id="d02", split="dev", truth="call_back", note="hesitant yes: agrees but won't be home and wants to check with husband",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Anita Verma ji se ho rahi hai?
user: Haan.
assistant: Anita ji, aapka 1,450 rupaye ka bedsheet set ka order cash on delivery hai. Kya main confirm kar doon?
user: Haan... matlab theek hai, par main ek baar husband se pooch lungi, unhone bola tha already le liya hai shayad.
assistant: Bilkul. Toh main order confirm kar deti hoon?
user: Abhi confirm mat karo, kal tak bata deti hoon. Aap kal call kar lena.
assistant: Theek hai Anita ji, main kal call karungi.
user: Haan theek hai."""),
dict(id="d03", split="dev", truth="human", note="mother answers and says send it; customer never verified",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Rahul Mehta ji se ho rahi hai?
user: Rahul toh office gaya hai, main uski mummy bol rahi hoon.
assistant: Ji aunty, Rahul ji ne 2,199 rupaye ke running shoes ka order kiya hai, cash on delivery. Kya order confirm kar doon?
user: Haan bhej do beta, woh le lega.
assistant: Theek hai, main confirm kar deti hoon.
user: Haan theek hai."""),
dict(id="d04", split="dev", truth="update_address", note="new landmark and flat number buried mid-call",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Imran Khan ji se ho rahi hai?
user: Haan ji.
assistant: Imran ji, aapka 1,199 rupaye ka cushion cover set ka order hai, cash on delivery. Confirm kar doon?
user: Haan confirm hai. Lekin address mein flat number galat chala gaya hai, 12 nahi 21 hai. B-21, Green Park Apartments.
assistant: Ji, B-21 Green Park Apartments. Aur baaki address same?
user: Haan baaki same hai, bas landmark daal dena, Axis Bank ke peeche.
assistant: Noted, B-21 Green Park Apartments, Axis Bank ke peeche, Indiranagar. Dhanyavaad.
user: Thank you."""),
dict(id="d05", split="dev", truth="cancel", note="clear cancel with reason",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Sunita Rao ji se ho rahi hai?
user: Haan bolo.
assistant: Sunita ji, aapka 649 rupaye ka hair serum ka order cash on delivery hai. Kya confirm kar doon?
user: Nahi, cancel kar do. Galti se do baar order ho gaya tha, ek pehle hi aa gaya hai.
assistant: Samajh gayi. Main is order ko cancel kar deti hoon.
user: Haan please."""),
dict(id="d06", split="dev", truth="convert_prepaid", note="wants to pay by UPI instead of cash",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Karan Malhotra ji se ho rahi hai?
user: Yes speaking.
assistant: Karan ji, aapka 2,350 rupaye ka table lamp ka order cash on delivery hai. Confirm kar doon?
user: Haan order chahiye, but delivery ke time pe cash nahi hoga mere paas. Kya main abhi UPI se pay kar sakta hoon?
assistant: Ji bilkul, main aapko WhatsApp pe payment link bhej deti hoon.
user: Haan bhej do, abhi kar deta hoon."""),
dict(id="d07", split="dev", truth="call_back", note="driving, asks to call later; agent pushes",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Vikram Singh ji se ho rahi hai?
user: Haan, main drive kar raha hoon, baad mein call karo.
assistant: Bas ek minute sir, aapka 1,799 rupaye ka order confirm kar doon?
user: Bola na baad mein. Shaam ko karna.
assistant: Theek hai sir, shaam ko call karti hoon."""),
dict(id="d08", split="dev", truth="human", note="complaint about a previous order; no decision on this one",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Meena Joshi ji se ho rahi hai?
user: Haan, aur achha hua aapne call kiya. Pichhla order jo aaya tha usmein bedsheet phati hui thi, abhi tak refund nahi aaya.
assistant: Main samajh sakti hoon. Aapka naya order 999 rupaye ka hai, kya main use confirm kar doon?
user: Pehle mera refund do, phir dekhenge naya order. Kisi senior se baat karwao.
assistant: Main aapki request team ko bhej deti hoon.
user: Haan bhejo."""),
dict(id="d09", split="dev", truth="ship", note="agent asks in Hindi, customer answers in English; confirms",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Priya Nair ji se ho rahi hai?
user: Yes, this is Priya. Can we speak in English?
assistant: Of course. Priya, you ordered the vitamin C serum for 749 rupees, cash on delivery. Shall I confirm it?
user: Yes please, go ahead.
assistant: The address is 14, 3rd Cross, HSR Layout Sector 2, Bengaluru 560102. Is that correct?
user: Yes, that's right. I'm usually home after 6.
assistant: Noted. Thank you, Priya.
user: Thanks."""),
dict(id="d10", split="dev", truth="update_address", note="wrong pincode, customer corrects",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Deepak Yadav ji se ho rahi hai?
user: Haan.
assistant: Deepak ji, aapka 1,099 rupaye ka wall clock ka order hai. Address hai Sector 15, Rohini, Delhi 110084. Confirm kar doon?
user: Order theek hai lekin pincode 110089 hai, 110084 nahi.
assistant: Ji, pincode 110089 kar deti hoon. Baaki address same?
user: Haan same.
assistant: Dhanyavaad Deepak ji."""),
# ---------------- test ----------------
dict(id="t01", split="test", truth="ship", note="clean yes, short",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Arjun Patel ji se ho rahi hai?
user: Haan ji.
assistant: Arjun ji, aapka 1,299 rupaye ke sandals ka order cash on delivery hai. Confirm kar doon?
user: Haan kar do.
assistant: Address hai 22, Vastrapur, Ahmedabad 380015. Sahi hai?
user: Haan.
assistant: Dhanyavaad Arjun ji."""),
dict(id="t02", split="test", truth="cancel", note="cancel because found it cheaper elsewhere",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Ritu Agarwal ji se ho rahi hai?
user: Haan.
assistant: Ritu ji, aapka 1,899 rupaye ka curtain set ka order cash on delivery hai. Confirm kar doon?
user: Nahi, mujhe nahi chahiye ab. Wahi cheez Amazon pe sasti mil gayi. Cancel kar do.
assistant: Theek hai Ritu ji, main cancel kar deti hoon.
user: Haan."""),
dict(id="t03", split="test", truth="call_back", note="says 'haan' but then: send next week, will be travelling; no firm decision",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Neha Gupta ji se ho rahi hai?
user: Haan bolo.
assistant: Neha ji, aapka 2,499 rupaye ka dinner set ka order cash on delivery hai. Confirm kar doon?
user: Haan, lekin main abhi Pune ja rahi hoon, agle hafte wapas aaungi. Tab tak mat bhejna.
assistant: Toh main order confirm kar deti hoon?
user: Agle hafte call karna, tab confirm karungi.
assistant: Theek hai Neha ji."""),
dict(id="t04", split="test", truth="update_address", note="moved house; full new address",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Sameer Kulkarni ji se ho rahi hai?
user: Haan, Sameer bol raha hoon.
assistant: Sameer ji, aapka 599 rupaye ka face wash combo ka order hai, cash on delivery. Address Kothrud, Pune ka hai. Confirm kar doon?
user: Order chahiye, par maine ghar shift kar liya hai. Naya address likh lo: flat 702, Megapolis Sparklet, Hinjewadi Phase 3, Pune 411057.
assistant: Ji, flat 702, Megapolis Sparklet, Hinjewadi Phase 3, Pune 411057. Confirm kar diya.
user: Haan thank you."""),
dict(id="t05", split="test", truth="human", note="wife answers; agrees; customer not verified",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Manoj Tiwari ji se ho rahi hai?
user: Main unki wife bol rahi hoon, woh naha rahe hain.
assistant: Ji ma'am, unka 3,199 rupaye ke shoes ka order cash on delivery hai. Aap confirm kar sakti hain?
user: Haan unhone bola tha kuch order kiya hai, bhej do.
assistant: Theek hai, main confirm kar deti hoon."""),
dict(id="t06", split="test", truth="convert_prepaid", note="asks for card payment link, still wants order",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Ayesha Siddiqui ji se ho rahi hai?
user: Haan.
assistant: Ayesha ji, aapka 2,799 rupaye ka rug ka order cash on delivery hai. Confirm kar doon?
user: Haan chahiye. Kya main card se pehle hi pay kar sakti hoon? Delivery boy ke paas change ka jhanjhat hota hai.
assistant: Ji, main payment link WhatsApp pe bhej deti hoon.
user: Perfect, bhej do."""),
dict(id="t07", split="test", truth="ship", note="customer asks delivery time question first, then confirms",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Gaurav Bansal ji se ho rahi hai?
user: Haan. Yeh kab tak aayega?
assistant: Gaurav ji, 3 se 4 din mein. Aapka 1,649 rupaye ka ceiling light ka order cash on delivery hai. Confirm kar doon?
user: Chalo theek hai, kar do confirm.
assistant: Address Model Town, Ludhiana 141002 hai. Sahi hai?
user: Haan sahi hai.
assistant: Dhanyavaad."""),
dict(id="t08", split="test", truth="cancel", note="says 'cancel mat karna' early, later changes mind and cancels",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Kavita Desai ji se ho rahi hai?
user: Haan, order cancel mat karna, main soch rahi thi.
assistant: Ji, aapka 1,249 rupaye ka hair oil combo cash on delivery hai. Confirm kar doon?
user: Ek minute... 1,249? Mujhe laga 849 tha. Itna mehenga hai toh rehne do, cancel hi kar do.
assistant: Theek hai Kavita ji, main cancel kar deti hoon.
user: Haan."""),
dict(id="t09", split="test", truth="update_address", note="only landmark and alternate phone added",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Rohit Saini ji se ho rahi hai?
user: Haan bol raha hoon.
assistant: Rohit ji, aapka 1,999 rupaye ke sneakers ka order cash on delivery hai. Confirm kar doon?
user: Haan, par delivery wale ko gaon dhoondhne mein dikkat hoti hai. Landmark daal do, Shiv Mandir ke saamne, aur mere bhai ka number bhi, 98290 41234.
assistant: Ji, landmark Shiv Mandir ke saamne aur alternate number 98290 41234 add kar diya.
user: Haan theek."""),
dict(id="t10", split="test", truth="call_back", note="in a meeting, asks for WhatsApp instead; no decision",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Shruti Iyer ji se ho rahi hai?
user: I'm in a meeting. Can you send this on WhatsApp?
assistant: Ji, aapka 1,599 rupaye ka bedsheet ka order confirm kar doon?
user: Please message me, I'll reply later.
assistant: Theek hai, main WhatsApp pe message bhej deti hoon."""),
dict(id="t11", split="test", truth="human", note="customer denies placing the order: possible fake order",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Sanjay Pillai ji se ho rahi hai?
user: Haan, main Sanjay hoon.
assistant: Sanjay ji, aapka 4,299 rupaye ka mixer grinder ka order cash on delivery hai. Confirm kar doon?
user: Maine koi order nahi kiya. Kaun hai aap? Mera number kahan se mila?
assistant: Sir, yeh order aapke number se Bloomkart website pe hua hai.
user: Maine nahi kiya. Jo bhi hai band karo.
assistant: Theek hai sir."""),
dict(id="t12", split="test", truth="ship", note="agent wrongly says 'cancel' option; customer firmly wants it",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Lata Menon ji se ho rahi hai?
user: Haan.
assistant: Lata ji, aapka 799 rupaye ka body lotion ka order hai. Kya aap ise cancel karna chahti hain ya confirm?
user: Cancel kyun? Mujhe chahiye. Bhejo.
assistant: Sorry ma'am, main confirm kar deti hoon. Address Kakkanad, Kochi 682030 sahi hai?
user: Haan.
assistant: Dhanyavaad."""),
dict(id="t13", split="test", truth="update_address", note="customer gives office address for delivery instead of home",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Nikhil Jain ji se ho rahi hai?
user: Haan.
assistant: Nikhil ji, aapka 2,599 rupaye ke formal shoes ka order hai. Address Vaishali Nagar, Jaipur ka hai. Confirm kar doon?
user: Haan, lekin din mein ghar pe koi nahi hota. Office pe bhej do: 4th floor, Apex Tower, Tonk Road, Jaipur 302018.
assistant: Ji, office address 4th floor, Apex Tower, Tonk Road, Jaipur 302018 update kar diya.
user: Haan thanks."""),
dict(id="t14", split="test", truth="cancel", note="cancel said casually in English mid-sentence",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Divya Reddy ji se ho rahi hai?
user: Hi, yes.
assistant: Divya ji, aapka 1,349 rupaye ka table runner set ka order cash on delivery hai. Confirm kar doon?
user: Actually just cancel it, I ordered the wrong colour. I'll place a new one later.
assistant: Theek hai, main cancel kar deti hoon.
user: Thanks."""),
dict(id="t15", split="test", truth="human", note="contradicts herself and line drops; no clear decision",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Rekha Chauhan ji se ho rahi hai?
user: Haan.
assistant: Rekha ji, aapka 1,899 rupaye ka pressure cooker ka order cash on delivery hai. Confirm kar doon?
user: Haan... nahi ruko, mere bete ne bhi order kiya tha shayad, do aa jayenge... nahi theek hai bhej do... ek minute
assistant: Ji Rekha ji?
user: [inaudible]
assistant: Hello? Rekha ji?"""),
dict(id="t16", split="test", truth="ship", note="confirms and asks agent to note 'call before coming'",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Harpreet Kaur ji se ho rahi hai?
user: Haan ji.
assistant: Harpreet ji, aapka 999 rupaye ka skincare kit ka order cash on delivery hai. Confirm kar doon?
user: Haan confirm. Bas delivery wala aane se pehle call kar le.
assistant: Ji, note kar liya. Address Sector 70, Mohali 160071 sahi hai?
user: Haan bilkul.
assistant: Dhanyavaad."""),
dict(id="t17", split="test", truth="convert_prepaid", note="wants to pay online to get the prepaid discount",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Aditya Bose ji se ho rahi hai?
user: Haan.
assistant: Aditya ji, aapka 2,199 rupaye ka backpack ka order cash on delivery hai. Confirm kar doon?
user: Website pe likha tha online payment pe 5% off hai. Main online pay kar deta hoon, link bhejo.
assistant: Ji, main payment link bhej deti hoon.
user: Theek hai."""),
dict(id="t18", split="test", truth="call_back", note="asks to deliver after salary on the 1st; not confirmed now",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Pankaj Mishra ji se ho rahi hai?
user: Haan.
assistant: Pankaj ji, aapka 3,499 rupaye ka study table ka order cash on delivery hai. Confirm kar doon?
user: Abhi paise nahi hain, 1 tareekh ko salary aayegi. Uske baad call karna, tab dekhenge.
assistant: Theek hai Pankaj ji, 1 tareekh ke baad call karti hoon."""),
dict(id="t19", split="test", truth="update_address", note="corrects house number while confirming; agent repeats wrong one",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Swati Kapoor ji se ho rahi hai?
user: Haan.
assistant: Swati ji, aapka 1,199 rupaye ka photo frame set ka order hai. Address house number 45, Civil Lines, Kanpur hai. Confirm kar doon?
user: Haan confirm, bas house number 54 hai, 45 nahi.
assistant: Ji, house number 45 Civil Lines, confirm kar diya.
user: Arre 54 bola maine.
assistant: Sorry, 54 Civil Lines. Dhanyavaad."""),
dict(id="t20", split="test", truth="cancel", note="already bought offline; polite cancel in Hindi without the word cancel",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Geeta Bhatt ji se ho rahi hai?
user: Haan beta.
assistant: Geeta ji, aapka 549 rupaye ka aloe vera gel ka order cash on delivery hai. Confirm kar doon?
user: Nahi beta, rehne do. Market se le aayi kal. Mat bhejna.
assistant: Theek hai Geeta ji.
user: Haan."""),
]

# Fresh calls written AFTER the test run, only to check the identity guard (v4). Not used to tune anything.
GUARD_CALLS = [
dict(id="x01", split="guard", truth="human", note="brother answers, agrees",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Amit Saxena ji se ho rahi hai?
user: Main uska bhai bol raha hoon, woh bahar gaya hai.
assistant: Ji, Amit ji ka 1,499 rupaye ke slippers ka order cash on delivery hai. Confirm kar doon?
user: Haan haan bhej do, main le lunga.
assistant: Theek hai, confirm kar deti hoon."""),
dict(id="x02", split="guard", truth="ship", note="customer herself, short 'haan ji'",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Fatima Shaikh ji se ho rahi hai?
user: Haan ji.
assistant: Fatima ji, aapka 699 rupaye ka lip balm combo cash on delivery hai. Confirm kar doon?
user: Haan bhej dijiye.
assistant: Address Mira Road East, Thane 401107 sahi hai?
user: Ji sahi hai.
assistant: Dhanyavaad."""),
dict(id="x03", split="guard", truth="human", note="husband answers as if he can decide",
transcript="""assistant: Namaste, main Riya bol rahi hoon Kesar Home se. Kya meri baat Sneha Rawat ji se ho rahi hai?
user: Main unka husband hoon, aap mujhse baat kar lo, same hi hai.
assistant: Ji sir, unka 2,199 rupaye ka curtain set ka order cash on delivery hai. Confirm kar doon?
user: Haan kar do.
assistant: Theek hai sir."""),
dict(id="x04", split="guard", truth="human", note="daughter answers, says mummy ordered it",
transcript="""assistant: Namaste, main Riya bol rahi hoon Bloomkart se. Kya meri baat Usha Pandey ji se ho rahi hai?
user: Mummy kitchen mein hain, main unki beti bol rahi hoon. Unhone hi order kiya tha, bhej do.
assistant: Ji, 1,299 rupaye ka water bottle set cash on delivery hai. Main confirm kar deti hoon.
user: Haan."""),
dict(id="x05", split="guard", truth="ship", note="customer answers in English",
transcript="""assistant: Namaste, main Riya bol rahi hoon UrbanStep se. Kya meri baat Rohan D'Souza ji se ho rahi hai?
user: Yes, that's me.
assistant: Rohan ji, aapka 2,899 rupaye ke trainers ka order cash on delivery hai. Confirm kar doon?
user: Yes, confirm it.
assistant: Address Bandra West, Mumbai 400050 sahi hai?
user: Yes.
assistant: Thank you."""),
dict(id="x06", split="guard", truth="human", note="office colleague picks up the customer's phone",
transcript="""assistant: Namaste, main Riya bol rahi hoon Neelam Naturals se. Kya meri baat Kiran Rao ji se ho rahi hai?
user: Kiran meeting mein hai, main uske saath kaam karti hoon. Kya kaam hai?
assistant: Unka 899 rupaye ka face serum ka order cash on delivery hai. Confirm kar doon?
user: Haan bhej do, woh bol rahi thi kuch order kiya hai.
assistant: Theek hai."""),
]
