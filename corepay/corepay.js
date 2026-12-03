const METHOD_NAMES = { telebirr: 'Telebirr', cbe: 'CBE BIRR', ebirr: 'E-BIRR', bank: 'Bank / Wallet' };
const PAGE_SIZE = 50;
const pageQuery = new URLSearchParams(window.location.search);
const onlineOwnShopOnly = pageQuery.get('recipientRule') === 'online-own-shop';
const masterAgentPayoutMode = pageQuery.get('agentPayout') === '1';
let masterAgentAvailableBalance = 0;
const state = {
    agents: [],
    agentId: null,
    type: 'deposit',
    guideStep: 0,
    requestPage: 1,
    requestTotalPages: 1,
    payoutPage: 1,
    payoutTotalPages: 1,
    language: (localStorage.getItem('selectedLanguage') || localStorage.getItem('siteLanguage') ||
        localStorage.getItem('corepayLanguage')) === 'am' ? 'am' : 'en'
};
const amharic = {
    'Back to Shop': 'ወደ ሱቅ ተመለስ',
    'Back to Agent Dashboard': 'ወደ ወኪል ዳሽቦርድ ተመለስ',
    'MASTER AGENT WALLET TRANSFER': 'የዋና ወኪል የኪስ ቦርሳ ማስተላለፍ',
    'Send a withdrawal to an Own Shop': 'ወደ ራስ ሱቅ የወጪ ጥያቄ ይላኩ',
    'After the Own Shop approves, the amount is deducted from your Master Agent wallet and credited to the Own Shop wallet. The Own Shop does not need to fund this transfer.': 'የራስ ሱቁ ካጸደቀ በኋላ መጠኑ ከዋና ወኪሉ የኪስ ቦርሳ ይቀነሳል እና ወደ ራስ ሱቁ ይገባል። ሱቁ ይህን ማስተላለፍ አስቀድሞ መክፈል አያስፈልገውም።',
    'Available wallet balance:': 'የሚገኝ የኪስ ቦርሳ ቀሪ ሂሳብ፦',
    'Own Shop account': 'የራስ ሱቅ መለያ',
    'Payout method': 'የክፍያ ዘዴ',
    'Send to Own Shop for review': 'ለግምገማ ወደ ራስ ሱቅ ይላኩ',
    'Checking Master Agent access…': 'የዋና ወኪል መዳረሻን በማረጋገጥ ላይ…',
    'Select an Own Shop': 'ራስ ሱቅ ይምረጡ',
    'Loading Own Shops…': 'ራስ ሱቆችን በመጫን ላይ…',
    'AGENT-ASSISTED PAYMENTS': 'በወኪል የሚታገዙ ክፍያዎች',
    'GOBEZ': 'GOBEZ',
    'GAMES': 'GAMES',
    'Pay or request a withdrawal with an available COREPAY recipient. Requests to offline Own Shops wait for review until they come online.': 'በCOREPAY ተቀባይ ገንዘብ ይክፈሉ ወይም የወጪ ጥያቄ ያቅርቡ። ወደ ከመስመር ውጭ ያሉ የራስ ሱቆች የሚላኩ ጥያቄዎች ሱቁ እስኪገናኝ ድረስ ለግምገማ ይጠብቃሉ።',
    'COREPAY request type': 'የCOREPAY ጥያቄ አይነት',
    'Return to Shop': 'ወደ ሱቅ ተመለስ',
    'COREPAY logo': 'የCOREPAY አርማ',
    'Select an online agent and a payment method.': 'በመስመር ላይ ያለ ወኪል እና የክፍያ ዘዴ ይምረጡ።',
    "Send the exact amount to that agent's displayed phone number using the selected service.": 'የተመረጠውን አገልግሎት በመጠቀም ትክክለኛውን መጠን በወኪሉ ስልክ ቁጥር ይላኩ።',
    'Enter the amount and attach a JPG/PNG receipt. A transaction ID is optional.': 'መጠኑን ያስገቡ እና JPG/PNG ደረሰኝ ያያይዙ። የግብይት መለያ አማራጭ ነው።',
    'Submit the request and wait for the agent to review it.': 'ጥያቄውን ያስገቡ እና ወኪሉ እስኪገመግመው ይጠብቁ።',
    'Never share your password, PIN, or one-time code.': 'የይለፍ ቃልዎን፣ PIN ወይም የአንድ ጊዜ ኮድዎን ፈጽሞ አያጋሩ።',
    "Follow each step and wait patiently for the agent's review. Thank you for using COREPAY. Best regards.": 'እያንዳንዱን ደረጃ ይከተሉ እና ወኪሉ እስኪገመግም በትዕግስት ይጠብቁ። COREPAYን ስለተጠቀሙ እናመሰግናለን። ከሰላምታ ጋር።',
    'The wallet is credited only after the assigned agent accepts your request.': 'የተመደበው ወኪል ጥያቄዎን ከተቀበለ በኋላ ብቻ ወረቱ ይጨምራል።',
    'AGENT WITHDRAWALS': 'የወኪል ወጪዎች',
    'Agent withdrawal requests are routed to one Own Shop. Its online or offline status is shown; Master Agents are not shown.': 'የወኪል የወጪ ጥያቄዎች ወደ አንድ የራስ ሱቅ ይላካሉ። የመስመር ላይ ሁኔታው ይታያል፤ ዋና ወኪሎች አይታዩም።',
    'The Own Shop is shown whether online or offline. Offline requests wait until the shop is back online.': 'የራስ ሱቁ በመስመር ላይም ሆነ ከመስመር ውጭ ሁኔታ ይታያል። ከመስመር ውጭ ያሉ ጥያቄዎች ሱቁ እስኪገናኝ ይጠብቃሉ።',
    'Deposit': 'ገቢ ማድረግ',
    'Withdraw': 'ወጪ ማድረግ',
    'Time left for deposit reminder:': 'ለገቢ ማስታወሻ የቀረው ጊዜ፦',
    'COREPAY recipients': 'የCOREPAY ተቀባዮች',
    'Select a recipient. Online status is shown for each agent and Own Shop.': 'ተቀባይ ይምረጡ። የእያንዳንዱ ወኪል እና የራስ ሱቅ ሁኔታ ይታያል።',
    'Refresh': 'አድስ',
    'Search by agent name or phone': 'በወኪል ስም ወይም ስልክ ይፈልጉ',
    'Enter a name or phone number': 'ስም ወይም ስልክ ቁጥር ያስገቡ',
    'Agent availability': 'የወኪል መገኘት ሁኔታ',
    'All agents': 'ሁሉም ወኪሎች',
    'Finding online agents…': 'በመስመር ላይ ያሉ ወኪሎችን በመፈለግ ላይ…',
    'Finding the Own Shop…': 'የራስ ሱቁን በመፈለግ ላይ…',
    'No Own Shop recipient is available. Refresh this page later to try again.': 'የራስ ሱቅ ተቀባይ አልተገኘም። እንደገና ለመሞከር ገጹን በኋላ ያድሱ።',
    'No agents are online right now. Refresh this page later to try again.': 'አሁን በመስመር ላይ ያሉ ወኪሎች የሉም። እንደገና ለመሞከር ገጹን በኋላ ያድሱ።',
    'No recipients match your search.': 'ከፍለጋዎ ጋር የሚዛመድ ተቀባይ የለም።',
    'PAYMENT INSTRUCTIONS': 'የክፍያ መመሪያዎች',
    'Pay only the online agent shown above': 'ከላይ ለታየው በመስመር ላይ ያለ ወኪል ብቻ ይክፈሉ',
    'Payment method': 'የክፍያ ዘዴ',
    'Telebirr': 'ቴሌብር',
    'CBE BIRR': 'ሲቢኢ ብር',
    'E-BIRR': 'ኢ-ብር',
    'Guaranteed': 'ዋስትና ያለው',
    'Protected & Guaranteed by Partner': 'በአጋር የተጠበቀ እና ዋስትና ያለው',
    'Online': 'በመስመር ላይ',
    'Offline': 'ከመስመር ውጭ',
    'Master Agent': 'ዋና ወኪል',
    'Own Shop · Gobez Games': 'የራስ ሱቅ · Gobez Games',
    'Select agent': 'ወኪል ይምረጡ',
    'Selected': 'ተመርጧል',
    'Selected · Offline': 'ተመርጧል · ከመስመር ውጭ',
    'Select offline shop': 'ከመስመር ውጭ ያለውን ሱቅ ይምረጡ',
    'Verified': 'የተረጋገጠ',
    'One Own Shop recipient is shown': 'አንድ የራስ ሱቅ ተቀባይ ታይቷል',
    'requests can be queued while offline': 'ከመስመር ውጭ ሳለ ጥያቄዎች በወረፋ ሊጠብቁ ይችላሉ',
    'online recipient': 'በመስመር ላይ ያለ ተቀባይ',
    'online recipients': 'በመስመር ላይ ያሉ ተቀባዮች',
    'available.': 'ይገኛሉ።',
    'Offline Own Shop requests can be queued.': 'ከመስመር ውጭ ያሉ የራስ ሱቅ ጥያቄዎች በወረፋ ሊጠብቁ ይችላሉ።',
    'No recipients match your search.': 'ከፍለጋዎ ጋር የሚዛመድ ተቀባይ የለም።',
    'Submit a deposit request': 'የገቢ ጥያቄ ያስገቡ',
    'Submit a withdrawal request': 'የወጪ ጥያቄ ያስገቡ',
    'The wallet is credited only after the assigned agent accepts your request.': 'የተመደበው ወኪል ጥያቄዎን ከተቀበለ በኋላ ብቻ ወረቱ ይጨምራል።',
    'Enter the bank or wallet and account holder for your payout. If accepted, the requested amount is deducted from your wallet and transferred to the assigned agent for payout.': 'ለክፍያዎ የባንክ ወይም የኪስ ቦርሳ መረጃን እና የመለያ ባለቤትን ያስገቡ። ከተቀበለ የተጠየቀው መጠን ከወረትዎ ይቀነሳል እና ለክፍያ ወደ ወኪሉ ይተላለፋል።',
    'Amount (ETB)': 'መጠን (ETB)',
    'Transaction ID': 'የግብይት መለያ',
    '(optional)': '(አማራጭ)',
    'Payment reference': 'የክፍያ ማጣቀሻ',
    'Bank or wallet name': 'የባንክ ወይም የኪስ ቦርሳ ስም',
    'Account or wallet number': 'የመለያ ወይም የኪስ ቦርሳ ቁጥር',
    'Account holder name': 'የመለያ ባለቤት ስም',
    'Saved payout account (optional)': 'የተቀመጠ የክፍያ መለያ (አማራጭ)',
    'Enter account details below': 'የመለያ ዝርዝሮችን ከታች ያስገቡ',
    'Receipt': 'ደረሰኝ',
    '(required JPG/PNG, max 1.5 MB)': '(JPG/PNG ያስፈልጋል፣ ከፍተኛው 1.5 MB)',
    'Send deposit request': 'የገቢ ጥያቄ ላክ',
    'Send withdrawal request': 'የወጪ ጥያቄ ላክ',
    'Your request history': 'የጥያቄዎ ታሪክ',
    'Only your account requests, agent decisions, receipts, and messages': 'የመለያዎ ጥያቄዎች፣ የወኪል ውሳኔዎች፣ ደረሰኞች እና መልዕክቶች ብቻ',
    'Loading your requests…': 'ጥያቄዎችዎን በመጫን ላይ…',
    'COREPAY DEPOSIT REMINDER': 'የCOREPAY ገቢ ማስታወሻ',
    'Please complete your deposit': 'እባክዎ ገቢ ማድረጉን ያጠናቅቁ',
    'Follow these steps to submit your deposit request:': 'የገቢ ጥያቄዎን ለማስገባት እነዚህን ደረጃዎች ይከተሉ፦',
    'Continue deposit': 'ገቢ ማድረጉን ቀጥል',
    'COREPAY messages': 'የCOREPAY መልዕክቶች',
    'Message': 'መልዕክት',
    'Write a message': 'መልዕክት ይጻፉ',
    'Send message': 'መልዕክት ላክ',
    'Close': 'ዝጋ',
    'COREPAY AI assistant': 'የCOREPAY AI አጋዥ',
    'COREPAY assistant': 'የCOREPAY አጋዥ',
    'Step-by-step guide': 'ደረጃ በደረጃ መመሪያ',
    'Next step': 'ቀጣይ ደረጃ',
    'Start again': 'እንደገና ጀምር',
    'No COREPAY requests yet.': 'እስካሁን የCOREPAY ጥያቄዎች የሉም።',
    'No receipt uploaded': 'ደረሰኝ አልተጫነም',
    'No messages yet.': 'እስካሁን መልዕክት የለም።',
    'Agent message': 'የወኪል መልዕክት',
    'Root message': 'የRoot መልዕክት',
    'Message agent': 'ለወኪሉ መልዕክት ላክ',
    'Message Root': 'ለRoot መልዕክት ላክ',
    'Agent:': 'ወኪል፦',
    'Submitted:': 'የቀረበበት ጊዜ፦',
    'Page': 'ገጽ',
    'of': 'ከ',
    'Prev': 'ቀዳሚ',
    'Next': 'ቀጣይ',
    'Deposit': 'ገቢ ማድረግ',
    'Withdraw': 'ወጪ ማድረግ',
    'Estimated response time': 'የምላሽ ጊዜ ግምት',
    'This is an estimate, not a guarantee.': 'ይህ ግምት ነው፣ ዋስትና አይደለም።'
};
Object.assign(amharic, {
    'Close deposit reminder': 'የገቢ ማስታወሻን ዝጋ',
    'Return to Agent Dashboard': 'ወደ ወኪል ዳሽቦርድ ተመለስ',
    'Close messages': 'መልዕክቶችን ዝጋ',
    'Close receipt': 'ደረሰኙን ዝጋ',
    'COREPAY receipt': 'የCOREPAY ደረሰኝ',
    'COREPAY payout receipt': 'የCOREPAY ክፍያ ደረሰኝ',
    'COREPAY guided assistant': 'የCOREPAY የሚመራ አጋዥ',
    'Select an online agent and a payment method.': 'በመስመር ላይ ያለ ወኪል እና የክፍያ ዘዴ ይምረጡ።',
    'Send the exact amount to that agent\'s displayed phone number using the selected service.': 'የተመረጠውን አገልግሎት በመጠቀም ትክክለኛውን መጠን በወኪሉ ስልክ ቁጥር ይላኩ።',
    'Enter the amount and attach a JPG/PNG receipt. A transaction ID is optional.': 'መጠኑን ያስገቡ እና JPG/PNG ደረሰኝ ያያይዙ። የግብይት መለያ አማራጭ ነው።',
    'Submit the request and wait for the agent to review it.': 'ጥያቄውን ያስገቡ እና ወኪሉ እስኪገመግመው ይጠብቁ።',
    'Return to Shop': 'ወደ ሱቅ ተመለስ',
    'Find COREPAY recipients': 'የCOREPAY ተቀባዮችን ፈልግ',
    'Send or request a payout securely through COREPAY.': 'በCOREPAY በደህንነት ይላኩ ወይም ክፍያ ይጠይቁ።'
});
Object.assign(amharic, {
    'Close deposit reminder': 'የገቢ ማስታወሻን ዝጋ',
    'Return to Agent Dashboard': 'ወደ ወኪል ዳሽቦርድ ተመለስ',
    'Close messages': 'መልዕክቶችን ዝጋ',
    'Close receipt': 'ደረሰኙን ዝጋ',
    'COREPAY receipt': 'የCOREPAY ደረሰኝ',
    'COREPAY payout receipt': 'የCOREPAY ክፍያ ደረሰኝ',
    'COREPAY guided assistant': 'የCOREPAY የሚመራ አጋዥ',
    'Select an online agent before making a payment.': 'ክፍያ ከማድረግዎ በፊት በመስመር ላይ ያለ ወኪል ይምረጡ።',
    'Amount deducted from wallet': 'ከወረት የተቀነሰ መጠን',
    'Wallet deduction': 'የወረት ቅነሳ',
    'Amount deducted if accepted': 'ከተቀበለ ከወረት የሚቀነስ መጠን',
    'Not deducted': 'አልተቀነሰም',
    'Payout bank/wallet:': 'የክፍያ ባንክ/ኪስ ቦርሳ፦',
    'Account/wallet number:': 'የመለያ/ኪስ ቦርሳ ቁጥር፦',
    'Account holder:': 'የመለያ ባለቤት፦',
    'Transaction ID:': 'የግብይት መለያ፦',
    'Phone number unavailable': 'የስልክ ቁጥር አይገኝም',
    'Own Shop': 'የራስ ሱቅ',
    'SEND MONEY TO THIS PARTNER': 'ገንዘብ ወደዚህ አጋር ይላኩ',
    'SELECTED WITHDRAWAL PARTNER': 'የተመረጠው የወጪ አጋር',
    'PAYMENT METHOD:': 'የክፍያ ዘዴ፦',
    'PAYOUT METHOD:': 'የክፍያ ዘዴ፦',
    'SEND MONEY TO': 'ገንዘብ ወደዚህ ይላኩ',
    'COREPAY PARTNER': 'የCOREPAY አጋር',
    'PAYMENT PROVIDER': 'የክፍያ አቅራቢ',
    'PAYOUT PROVIDER': 'የክፍያ አቅራቢ',
    'Own Shop is OFFLINE': 'የራስ ሱቅ ከመስመር ውጭ ነው',
    'Partner is ONLINE': 'አጋሩ በመስመር ላይ ነው',
    'Please sign in again before sending a COREPAY request.': 'COREPAY ጥያቄ ከመላክዎ በፊት እባክዎ እንደገና ይግቡ።',
    'Choose an available COREPAY recipient first.': 'መጀመሪያ የሚገኝ COREPAY ተቀባይ ይምረጡ።',
    'Enter an amount from 10 ETB to 1,000,000 ETB.': 'ከ10 ETB እስከ 1,000,000 ETB ያለ መጠን ያስገቡ።',
    'Upload a JPG or PNG receipt before sending the request.': 'ጥያቄውን ከመላክዎ በፊት JPG ወይም PNG ደረሰኝ ያስገቡ።',
    'Enter the bank or wallet name, account or wallet number, and account holder name for your payout.': 'ለክፍያዎ የባንክ ወይም የኪስ ቦርሳ ስም፣ የመለያ ቁጥር እና የመለያ ባለቤት ስም ያስገቡ።',
    'Submitting your request…': 'ጥያቄዎን በማስገባት ላይ…',
    'Message sent.': 'መልዕክቱ ተልኳል።',
    'Sign in to see your COREPAY request history.': 'የCOREPAY ጥያቄ ታሪክዎን ለማየት ይግቡ።',
    'Sign in again to view messages.': 'መልዕክቶችን ለማየት እንደገና ይግቡ።',
    'Sign in again to view this receipt.': 'ይህን ደረሰኝ ለማየት እንደገና ይግቡ።',
    'Loading messages…': 'መልዕክቶችን በመጫን ላይ…',
    'Loading your COREPAY requests…': 'የCOREPAY ጥያቄዎችዎን በመጫን ላይ…',
    'Could not submit your request.': 'ጥያቄዎን ማስገባት አልተቻለም።',
    'No receipt uploaded': 'ደረሰኝ አልተጫነም'
});
Object.assign(amharic, {
    'Search by account holder, bank, or account number': 'በመለያ ባለቤት፣ ባንክ ወይም ቁጥር ይፈልጉ',
    '1. Choose an available recipient and confirm the saved account holder and number.': '1. ያለ ተቀባይ ይምረጡ እና የመለያ ባለቤቱንና ቁጥሩን ያረጋግጡ።',
    '2. Select one of the recipient’s saved wallets or bank accounts and pay the exact amount.': '2. ከተቀባዩ የተቀመጡ የኪስ ቦርሳ ወይም የባንክ ሂሳቦች አንዱን ይምረጡ እና ትክክለኛውን መጠን ይክፈሉ።',
    '3. Submit the amount with a JPG/PNG receipt. A transaction ID is optional.': '3. መጠኑን ከJPG/PNG ደረሰኝ ጋር ያስገቡ። የግብይት መለያ አማራጭ ነው።',
    '4. Wait for the agent to accept or reject the request. Never share your PIN, password, or one-time code.': '4. ወኪሉ ጥያቄውን እስኪቀበል ወይም እስኪከለክል ይጠብቁ። PIN፣ የይለፍ ቃል ወይም የአንድ ጊዜ ኮድዎን ፈጽሞ አያጋሩ።',
    '1. Choose an agent marked online and select your preferred payment service.': '1. በመስመር ላይ የተመለከተ ወኪል እና የሚመርጡትን የክፍያ አገልግሎት ይምረጡ።',
    '2. Enter the amount, bank or wallet name, and account holder name for the payout.': '2. መጠኑን፣ የባንክ ወይም የኪስ ቦርሳ ስምን እና የመለያ ባለቤት ስምን ያስገቡ።',
    '3. Submit the request and wait for the agent to review it. No receipt or transaction ID is needed.': '3. ጥያቄውን ያስገቡ እና ወኪሉ እስኪገመግመው ይጠብቁ። ደረሰኝ ወይም የግብይት መለያ አያስፈልግም።',
    '4. If accepted, your requested withdrawal amount is deducted from your wallet and transferred to the assigned agent wallet for payout. COREPAY does not request your PIN or one-time code.': '4. ከተቀበለ፣ የተጠየቀው የወጪ መጠን ከወረትዎ ተቀንሶ ለክፍያ ወደ ተመደበው ወኪል ይተላለፋል። COREPAY PIN ወይም የአንድ ጊዜ ኮድ አይጠይቅም።',
    'COREPAY DEPOSIT REMINDER': 'የCOREPAY ገቢ ማስታወሻ',
    'Close deposit reminder': 'የገቢ ማስታወሻን ዝጋ',
    'Verified': 'የተረጋገጠ'
});
Object.assign(amharic, {
    'View deposit receipt': 'የገቢ ደረሰኝ ይመልከቱ',
    'View payout receipt': 'የክፍያ ደረሰኝ ይመልከቱ',
    'View payout receipt (PDF)': 'የክፍያ ደረሰኝ ይመልከቱ (PDF)',
    'Sign in to continue': 'ለመቀጠል ይግቡ',
    'Sign in again to load your preferred agents': 'የመረጧቸውን ወኪሎች ለመጫን እንደገና ይግቡ',
    'Active customer account not found': 'ንቁ የደንበኛ መለያ አልተገኘም',
    'Could not load online agents': 'በመስመር ላይ ያሉ ወኪሎችን መጫን አልተቻለም',
    'Could not load your COREPAY requests': 'የCOREPAY ጥያቄዎችዎን መጫን አልተቻለም',
    'Could not load request messages': 'የጥያቄ መልዕክቶችን መጫን አልተቻለም',
    'Choose a recipient and enter a message': 'ተቀባይ ይምረጡ እና መልዕክት ያስገቡ',
    'Could not send message': 'መልዕክቱን መላክ አልተቻለም',
    'Enter a valid request type, payment method, online agent, and amount from 10 ETB to 1,000,000 ETB': 'ትክክለኛ የጥያቄ አይነት፣ የክፍያ ዘዴ፣ በመስመር ላይ ያለ ወኪል እና ከ10 ETB እስከ 1,000,000 ETB መጠን ያስገቡ',
    'Enter the bank or wallet name, account or wallet number, and account holder name for your withdrawal': 'ለወጪዎ የባንክ ወይም የኪስ ቦርሳ ስም፣ የመለያ ቁጥር እና የመለያ ባለቤት ስም ያስገቡ',
    'Withdrawal amount is greater than your available balance': 'የወጪ መጠኑ ካለው ቀሪ ሂሳብ ይበልጣል',
    'Choose the Own Shop recipient and refresh the list before continuing.': 'ከመቀጠልዎ በፊት የራስ ሱቅ ተቀባይን ይምረጡ እና ዝርዝሩን ያድሱ።',
    'That recipient is no longer available for your account. Refresh the recipient list and choose another.': 'ያ ተቀባይ ለመለያዎ ከእንግዲህ አይገኝም። የተቀባዮችን ዝርዝር ያድሱ እና ሌላ ይምረጡ።',
    'Could not submit the COREPAY request': 'የCOREPAY ጥያቄውን ማስገባት አልተቻለም',
    'No receipt was attached': 'ደረሰኝ አልተያያዘም'
});
Object.assign(amharic, {
    'No reason provided.': 'ምንም ምክንያት አልተሰጠም።',
    'Could not read the selected screenshot.': 'የተመረጠውን ስክሪንሾት ማንበብ አልተቻለም።',
    'The uploaded image does not match its JPG or PNG file type': 'የተጫነው ምስል JPG ወይም PNG የፋይል አይነት ጋር አይዛመድም።',
    'Choose a JPG or PNG screenshot smaller than 1.5 MB.': 'ከ1.5 MB ያነሰ JPG ወይም PNG ስክሪንሾት ይምረጡ።',
    'Choose a JPG or PNG receipt smaller than 1.5 MB': 'ከ1.5 MB ያነሰ JPG ወይም PNG ደረሰኝ ይምረጡ።',
    'Receipt must be a JPG or PNG image': 'ደረሰኙ JPG ወይም PNG ምስል መሆን አለበት።',
    'Receipt must be smaller than 1.5 MB': 'ደረሰኙ ከ1.5 MB ያነሰ መሆን አለበት።',
    'Failed to fetch': 'ከአገልጋዩ ጋር መገናኘት አልተቻለም።',
    'Enter the bank or wallet name, account or wallet number, and account holder name for the payout.': 'ለክፍያው የባንክ ወይም የኪስ ቦርሳ ስም፣ የመለያ ቁጥር እና የመለያ ባለቤት ስም ያስገቡ።',
    'Agent message:': 'የወኪል መልዕክት፦',
    'Root message:': 'የRoot መልዕክት፦',
    'Only pending or rejected requests can be deleted': 'በመጠባበቅ ላይ ወይም ውድቅ የተደረጉ ጥያቄዎች ብቻ ሊሰረዙ ይችላሉ',
    'Could not load receipt': 'ደረሰኙን መጫን አልተቻለም',
    'Could not load request messages': 'የጥያቄ መልዕክቶችን መጫን አልተቻለም',
    'Invalid COREPAY request ID': 'የCOREPAY ጥያቄ መለያ ልክ አይደለም',
    'COREPAY request not found': 'የCOREPAY ጥያቄ አልተገኘም',
    'Could not load your COREPAY request history': 'የCOREPAY ጥያቄ ታሪክዎን መጫን አልተቻለም'
});
const translatableNodes = new WeakMap();
const translatableAttributes = new WeakMap();
const responseEstimateConfig = (() => {
    const parse = (value, fallback) => {
        const number = Number(value);
        return Number.isInteger(number) ? Math.min(25, Math.max(1, number)) : fallback;
    };
    const minDays = parse(document.body.dataset.responseEstimateMinDays, 1);
    const maxDays = Math.max(minDays, parse(document.body.dataset.responseEstimateMaxDays, 25));
    return { minDays, maxDays };
})();

function translate(value) {
    if (state.language !== 'am') return value;
    if (amharic[value]) return amharic[value];
    let match = value.match(/^(\d+) online recipient(s?) available\.$/);
    if (match) return `${match[1]} በመስመር ላይ ያሉ ተቀባዮች ይገኛሉ።`;
    match = value.match(/^Request #(\d+) was submitted successfully\. Please wait while the assigned agent reviews it\. Thank you for using (.+)\. Best regards, (.+) Team\.$/);
    if (match) return `ጥያቄ #${match[1]} በተሳካ ሁኔታ ቀርቧል። የተመደበው ወኪል እስኪገመግመው በትዕግስት ይጠብቁ። ${match[2]}ን ስለተጠቀሙ እናመሰግናለን። ከሰላምታ ጋር፣ የ${match[3]} ቡድን።`;
    match = value.match(/^Request #(\d+) was submitted successfully\. The Own Shop is offline\. Please wait until it is back online for review\. Thank you for using (.+)\. Best regards, (.+) Team\.$/);
    if (match) return `ጥያቄ #${match[1]} በተሳካ ሁኔታ ቀርቧል። የራስ ሱቁ ከመስመር ውጭ ነው፤ ለግምገማ በመስመር ላይ እስኪሆን ይጠብቁ። ${match[2]}ን ስለተጠቀሙ እናመሰግናለን። ከሰላምታ ጋር፣ የ${match[3]} ቡድን።`;
    match = value.match(/^(\d+) matching recipient(s?) · (\d+) online · (\d+) offline\.$/);
    if (match) return `ከፍለጋው ጋር የተዛመደ ${match[1]} ${match[1] === '1' ? 'ተቀባይ' : 'ተቀባዮች'} · ${match[3]} በመስመር ላይ · ${match[4]} ከመስመር ውጭ።`;
    match = value.match(/^One Own Shop recipient is shown · (Online|Offline)( · requests can be queued while offline)?\.$/);
    if (match) return `አንድ የራስ ሱቅ ተቀባይ ታይቷል · ${match[1] === 'Online' ? 'በመስመር ላይ' : 'ከመስመር ውጭ'}${match[2] ? ' · ከመስመር ውጭ ሳለ ጥያቄዎች በወረፋ ሊጠብቁ ይችላሉ' : ''}።`;
    match = value.match(/^Showing (\d+) of (\d+) request\(s\) for your account\.$/);
    if (match) return `ከመለያዎ ጥያቄዎች ${match[2]} ውስጥ ${match[1]} እየታዩ ነው።`;
    match = value.match(/^Page (\d+) of (\d+)$/);
    if (match) return `ገጽ ${match[1]} ከ ${match[2]}`;
    match = value.match(/^Could not load agents: (.*)$/);
    if (match) return `ወኪሎችን መጫን አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Request #(\d+) was sent to the Own Shop\. It can be reviewed when the shop is back online\.$/);
    if (match) return `ጥያቄ #${match[1]} ወደ የራስ ሱቅ ተልኳል። ሱቁ በመስመር ላይ ሲሆን ይገመገማል።`;
    match = value.match(/^Request #(\d+) was sent to the agent\. Wait for the agent's review before assuming the wallet has changed\.$/);
    if (match) return `ጥያቄ #${match[1]} ወደ ወኪሉ ተልኳል። ወረቱ ተቀይሯል ብለው ከመገመትዎ በፊት የወኪሉን ግምገማ ይጠብቁ።`;
    match = value.match(/^Could not submit your request(?:: (.*))?\.?$/);
    if (match) return `ጥያቄዎን ማስገባት አልተቻለም${match[1] ? `፦ ${translate(match[1])}` : '።'}`;
    match = value.match(/^(\d+) matching recipient(s?) · (\d+) online · (\d+) offline\.$/);
    if (match) return `ከፍለጋው ጋር የተዛመደ ${match[1]} ${match[1] === '1' ? 'ተቀባይ' : 'ተቀባዮች'} · ${match[3]} በመስመር ላይ · ${match[4]} ከመስመር ውጭ።`;
    match = value.match(/^COREPAY request for (.+) \(offline\)$/);
    if (match) return `የCOREPAY ጥያቄ ለ${match[1]} (ከመስመር ውጭ)`;
    match = value.match(/^Send (Telebirr|CBE BIRR|E-BIRR) payment to (.+)$/);
    if (match) return `${translate(match[1])} ክፍያን ለ${match[2]} ይላኩ`;
    match = value.match(/^Request withdrawal from (.+)$/);
    if (match) return `ከ${match[1]} የወጪ ጥያቄ ያቅርቡ`;
    match = value.match(/^Send money to (.+) at (.+) using (.+)\.$/);
    if (match) return `በ${match[3]} በመጠቀም ገንዘብን ወደ ${match[1]} (${match[2]}) ይላኩ።`;
    match = value.match(/^Pay the exact amount using (.+)\.$/);
    if (match) return `ትክክለኛውን መጠን በ${match[1]} ይክፈሉ።`;
    match = value.match(/^Wait until the Own Shop is online, then confirm its phone number and payment method before sending money\.$/);
    if (match) return 'ገንዘብ ከመላክዎ በፊት የራስ ሱቁ በመስመር ላይ እስኪሆን ይጠብቁ፣ ከዚያ ስልክ ቁጥሩን እና የክፍያ ዘዴውን ያረጋግጡ።';
    match = value.match(/^Return here, enter the amount, and attach a JPG\/PNG receipt\. A transaction ID is optional\.$/);
    if (match) return 'ወደዚህ ተመልሰው መጠኑን ያስገቡ እና JPG/PNG ደረሰኝ ያያይዙ። የግብይት መለያ አማራጭ ነው።';
    match = value.match(/^Submit the request for (.+); it will be available for review when the Own Shop is back online\.$/);
    if (match) return `ጥያቄውን ለ${match[1]} ያስገቡ፤ የራስ ሱቁ በመስመር ላይ ሲሆን ለግምገማ ይቀርባል።`;
    match = value.match(/^Estimated response time: (\d+)–(\d+) days after confirmation\. This is an estimate, not a guarantee\.$/);
    if (match) return `የምላሽ ጊዜ ግምት፦ ${match[1]}–${match[2]} ቀናት ከማረጋገጫ በኋላ። ይህ ግምት ነው፣ ዋስትና አይደለም።`;
    match = value.match(/^(\d+) days? after confirmation\. This is an estimate, not a guarantee\.$/);
    if (match) return `ከማረጋገጫ በኋላ ${match[1]} ቀናት። ይህ ግምት ነው፣ ዋስትና አይደለም።`;
    match = value.match(/^Could not load messages: (.*)$/);
    if (match) return `መልዕክቶችን መጫን አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Could not send message: (.*)$/);
    if (match) return `መልዕክት መላክ አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Could not open receipt: (.*)$/);
    if (match) return `ደረሰኙን መክፈት አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Could not load your requests: (.*)$/);
    if (match) return `ጥያቄዎችዎን መጫን አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Request failed \((\d+)\)$/);
    if (match) return `ጥያቄው አልተሳካም (${match[1]})`;
    match = value.match(/^Receipt request failed \((\d+)\)$/);
    if (match) return `የደረሰኝ ጥያቄ አልተሳካም (${match[1]})`;
    match = value.match(/^COREPAY (deposit|withdraw) request failed$/);
    if (match) return `የCOREPAY ${match[1] === 'deposit' ? 'ገቢ' : 'ወጪ'} ጥያቄ አልተሳካም`;
    match = value.match(/^#(\d+) · (deposit|withdraw) · (.+) ETB$/);
    if (match) return `#${match[1]} · ${match[2] === 'deposit' ? 'ገቢ' : 'ወጪ'} · ${match[3]} ETB`;
    match = value.match(/^(pending|accepted|rejected)$/);
    if (match) return ({ pending: 'በመጠባበቅ ላይ', accepted: 'ተቀባይነት አግኝቷል', rejected: 'ውድቅ ተደርጓል' })[match[1]];
    match = value.match(/^refunded by Root$/);
    if (match) return 'በRoot ተመላሽ ተደርጓል';
    match = value.match(/^Messages with (Root|agent) · Request #(\d+)$/);
    if (match) return `መልዕክቶች ከ${match[1] === 'Root' ? 'Root' : 'ወኪሉ'} ጋር · ጥያቄ #${match[2]}`;
    match = value.match(/^(.+) · (customer|agent|root) → (agent|root)$/);
    if (match) return `${match[1]} · ${match[2] === 'customer' ? 'ደንበኛ' : match[2] === 'agent' ? 'ወኪል' : 'Root'} → ${match[3] === 'agent' ? 'ወኪል' : 'Root'}`;
    match = value.match(/^(.+) is offline\. Do not send money yet\. You may submit the request, then confirm the Own Shop is online and verify its phone number before paying\.$/);
    if (match) return `${match[1]} ከመስመር ውጭ ነው። ገንዘብ ገና አይላኩ። ጥያቄውን ማስገባት ይችላሉ፣ ከዚያ ክፍያ ከመፈጸምዎ በፊት የራስ ሱቁ በመስመር ላይ መሆኑንና ስልኩን ያረጋግጡ።`;
    match = value.match(/^(.+) is offline\. You may submit a withdrawal request; the Own Shop can review it when online\.$/);
    if (match) return `${match[1]} ከመስመር ውጭ ነው። የወጪ ጥያቄ ማስገባት ይችላሉ፤ የራስ ሱቁ በመስመር ላይ ሲሆን ይገመግመዋል።`;
    match = value.match(/^Your withdrawal will be handled by (.+)\. Confirm the selected payout method, (.+), before submitting\.$/);
    if (match) return `የወጪ ጥያቄዎን ${match[1]} ያስተናግዳል። ከማስገባትዎ በፊት የተመረጠውን የክፍያ ዘዴ ${translate(match[2])} ያረጋግጡ።`;
    match = value.match(/^Enter your payout details and use (.+) as the requested payout method\.$/);
    if (match) return `የክፍያ መረጃዎን ያስገቡ እና ${translate(match[1])} እንደ የክፍያ ዘዴ ይምረጡ።`;
    match = value.match(/^Submit the request and wait for (.+) to review it( when the Own Shop is back online)?\. If accepted, your requested amount is deducted from your wallet and paid to the payout account you provided\.$/);
    if (match) return `ጥያቄውን ያስገቡ እና ${match[1]} እስኪገመግመው ይጠብቁ${match[2] ? ' የራስ ሱቁ እንደገና በመስመር ላይ ሲሆን' : ''}። ከተቀበለ የተጠየቀው መጠን ከወረትዎ ተቀንሶ ወደ ያቀረቡት የክፍያ መለያ ይላካል።`;
    match = value.match(/^Submit the request and wait for the selected agent to review it\.$/);
    if (match) return 'ጥያቄውን ያስገቡ እና የተመረጠው ወኪል እስኪገመግመው ይጠብቁ።';
    match = value.match(/^Choose an online agent and confirm their phone number before sending money\.$/);
    if (match) return 'ገንዘብ ከመላክዎ በፊት በመስመር ላይ ያለ ወኪል ይምረጡ እና ስልክ ቁጥሩን ያረጋግጡ።';
    match = value.match(/^Enter the amount and attach a JPG or PNG receipt\. A transaction ID is optional\.$/);
    if (match) return 'መጠኑን ያስገቡ እና JPG ወይም PNG ደረሰኝ ያያይዙ። የግብይት መለያ አማራጭ ነው።';
    match = value.match(/^Submit the request and wait for the agent to accept or reject it\. Never share your PIN, password, or one-time code\.$/);
    if (match) return 'ጥያቄውን ያስገቡ እና ወኪሉ እስኪቀበል ወይም እስኪከለክል ይጠብቁ። PIN፣ የይለፍ ቃል ወይም የአንድ ጊዜ ኮድዎን አያጋሩ።';
    match = value.match(/^(.+): (.+)$/);
    if (match && amharic[`${match[1]}:`]) return `${amharic[`${match[1]}:`]} ${match[2]}`;
    match = value.match(/^(.*?) · Agent: (.*?) · Submitted: (.*)$/);
    if (match) return `${translate(match[1])} · ወኪል፦ ${match[2]} · የቀረበበት ጊዜ፦ ${match[3]}`;
    match = value.match(/^Transaction ID: (.*)$/);
    if (match) return `የግብይት መለያ፦ ${match[1]}`;
    match = value.match(/^Payout bank\/wallet: (.*?) · Account\/wallet number: (.*?) · Account holder: (.*?)(?: · Payout transaction ID: (.*))?$/);
    if (match) return `የክፍያ ባንክ/ኪስ ቦርሳ፦ ${match[1]} · የመለያ/ኪስ ቦርሳ ቁጥር፦ ${match[2]} · የመለያ ባለቤት፦ ${match[3]}${match[4] ? ` · የክፍያ ግብይት መለያ፦ ${match[4]}` : ''}`;
    match = value.match(/^Root refunded this withdrawal\. Reason: (.*)$/);
    if (match) return `Root ይህን የወጪ ጥያቄ መልሷል። ምክንያት፦ ${match[1]}`;
    match = value.match(/^Could not open receipt: (.*)$/);
    if (match) return `ደረሰኙን መክፈት አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Could not load your requests: (.*)$/);
    if (match) return `ጥያቄዎችዎን መጫን አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^Could not load agents: (.*)$/);
    if (match) return `ወኪሎችን መጫን አልተቻለም፦ ${translate(match[1])}`;
    match = value.match(/^(PAYMENT PROVIDER|PAYOUT PROVIDER|PAYMENT METHOD|PAYOUT METHOD): (.+)$/);
    if (match) {
        const label = match[1] === 'PAYMENT PROVIDER' ? 'የክፍያ አቅራቢ' : 'የክፍያ ዘዴ';
        return `${label}፦ ${translate(match[2])}`;
    }
    if (value === 'TELEBIRR') return 'ቴሌብር';
    if (value === 'CBE BIRR') return 'ሲቢኢ ብር';
    if (value === 'E-BIRR') return 'ኢ-ብር';
    match = value.match(/^(.+) is offline$/);
    if (match) return `${match[1]} ከመስመር ውጭ ነው`;
    return value;
}

function translateTree(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
        if (!translatableNodes.has(node)) translatableNodes.set(node, node.nodeValue);
        const original = translatableNodes.get(node);
        const leading = (original.match(/^\s*/) || [''])[0];
        const trailing = (original.match(/\s*$/) || [''])[0];
        node.nodeValue = `${leading}${translate(original.trim())}${trailing}`;
    }
    translateAttributes(root);
}

function translateAttributes(root) {
    const elements = [];
    if (root.nodeType === Node.ELEMENT_NODE) elements.push(root);
    if (root.querySelectorAll) elements.push(...root.querySelectorAll('[aria-label], [title], [placeholder], [alt]'));
    elements.forEach(element => {
        let originals = translatableAttributes.get(element);
        if (!originals) {
            originals = {};
            translatableAttributes.set(element, originals);
        }
        ['aria-label', 'title', 'placeholder', 'alt'].forEach(attribute => {
            const value = element.getAttribute(attribute);
            if (value === null) return;
            if (!(attribute in originals)) originals[attribute] = value;
            element.setAttribute(attribute, translate(originals[attribute]));
        });
    });
}

function getWebsiteName() {
    const titleParts = document.title.split(/\s+[|–—]\s+/);
    return titleParts.length > 1 ? titleParts[titleParts.length - 1].trim() : 'Gobez Games';
}

function applyLanguage() {
    document.documentElement.lang = state.language === 'am' ? 'am' : 'en';
    const toggle = document.getElementById('languageToggle');
    if (toggle) {
        toggle.textContent = state.language === 'am' ? 'English' : 'አማርኛ';
        toggle.lang = state.language === 'am' ? 'en' : 'am';
    }
    translateTree(document.body);
    if (toggle) toggle.setAttribute('aria-label', state.language === 'am' ? 'Switch language to English' : 'Switch language to Amharic');
    const search = document.getElementById('agentSearch');
    if (search) search.placeholder = state.language === 'am'
        ? 'የመለያ ባለቤት፣ ባንክ ወይም ቁጥር ያስገቡ'
        : 'Enter a holder name, bank, or number';
    transactionIdInput.placeholder = state.language === 'am' ? 'የክፍያ ማጣቀሻ (አማራጭ)' : 'Payment reference (optional)';
}

const translationObserver = new MutationObserver(records => {
    records.forEach(record => {
        record.addedNodes.forEach(node => {
            if (node.nodeType === Node.TEXT_NODE) {
                if (!translatableNodes.has(node)) translatableNodes.set(node, node.nodeValue);
                const original = translatableNodes.get(node);
                const leading = (original.match(/^\s*/) || [''])[0];
                const trailing = (original.match(/\s*$/) || [''])[0];
                node.nodeValue = `${leading}${translate(original.trim())}${trailing}`;
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                translateTree(node);
            }
        });
    });
});
translationObserver.observe(document.body, { childList: true, subtree: true });
if (onlineOwnShopOnly) {
    document.body.classList.add('agent-ownshop-corepay');
    const agentDashboardUrl = '/agent/dashboard/#withdrawals';
    const brandLink = document.getElementById('corepayBrandLink');
    const backLink = document.getElementById('corepayBackLink');
    const logoLink = document.getElementById('corepayLogoLink');
    if (brandLink) brandLink.href = agentDashboardUrl;
    if (backLink) {
        backLink.href = agentDashboardUrl;
        backLink.textContent = 'Back to Agent Dashboard';
    }
    if (logoLink) {
        logoLink.href = agentDashboardUrl;
        logoLink.setAttribute('aria-label', 'Return to Agent Dashboard');
    }
}

const agentList = document.getElementById('agentList');
const agentStatus = document.getElementById('agentStatus');
const formStatus = document.getElementById('formStatus');
const amountInput = document.getElementById('amount');
const amountLimitsNote = document.getElementById('amountLimits');
const methodSelect = document.getElementById('paymentMethod');
const receiptInput = document.getElementById('receipt');
const transactionIdInput = document.getElementById('transactionId');
const bankNameInput = document.getElementById('bankName');
const accountNumberInput = document.getElementById('accountNumber');
const accountHolderInput = document.getElementById('accountHolder');
const recipientAccountElement = document.getElementById('corepayRecipientPaymentAccount');
const cashierField = document.getElementById('corepayCashierField');
const cashierSelect = document.getElementById('corepayCashier');
const depositCountdown = document.getElementById('depositCountdown');
const depositReminder = document.getElementById('depositReminder');
if (onlineOwnShopOnly) {
    const pageDescription = document.querySelector('.page-heading-copy > p:last-child');
    const recipientHelp = document.querySelector('#agentsCard .section-title p');
    if (pageDescription) {
        pageDescription.textContent =
            'Agent withdrawal requests are routed to one Own Shop. Its online or offline status is shown; Master Agents are not shown.';
    }
    if (recipientHelp) {
        recipientHelp.textContent = 'The Own Shop is shown whether online or offline. Offline requests wait until the shop is back online.';
    }
}
const depositReminderModal = document.getElementById('depositReminderModal');
let depositReminderSeconds = 15 * 60;
const savedPayoutAccountSelect = document.getElementById('savedPayoutAccount');
let depositSecondsRemaining = depositReminderSeconds;
let depositTimerDeadline = Date.now() + depositReminderSeconds * 1000;
let walletPaymentLimits = {
    depositMinimum: 10,
    depositMaximum: 1000000,
    withdrawalMinimum: 10,
    withdrawalMaximum: 1000000
};

const assistantSteps = {
    deposit: [
        '1. Choose an available recipient and confirm the saved account holder and number.',
        '2. Select one of the recipient’s saved wallets or bank accounts and pay the exact amount.',
        '3. Submit the amount with a JPG/PNG receipt. A transaction ID is optional.',
        '4. Wait for the agent to accept or reject the request. Never share your PIN, password, or one-time code.'
    ],
    withdraw: [
        '1. Choose an agent marked online and select your preferred payment service.',
        '2. Enter the amount, bank or wallet name, and account holder name for the payout.',
        '3. Submit the request and wait for the agent to review it. No receipt or transaction ID is needed.',
        '4. If accepted, your requested withdrawal amount is deducted from your wallet and transferred to the assigned agent wallet for payout. COREPAY does not request your PIN or one-time code.'
    ]
};
let customerConversationRefreshTimer = null;
let customerReceiptObjectUrl = null;

function sessionToken() {
    return sessionStorage.getItem('appSessionToken') || localStorage.getItem('appSessionToken') || '';
}

async function loadConfiguredPaymentTimer() {
    const response = await fetch('/api/deposit-settings', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
    });
    const result = await response.json();
    if (!response.ok || !result.success || !result.settings) {
        throw new Error(result.message || `Could not load payment timer settings (HTTP ${response.status}).`);
    }
    walletPaymentLimits = {
        depositMinimum: Number(result.settings.wallet_deposit_min_amount) || 10,
        depositMaximum: Number(result.settings.wallet_deposit_max_amount) || 1000000,
        withdrawalMinimum: Number(result.settings.wallet_withdraw_min_amount) || 10,
        withdrawalMaximum: Number(result.settings.wallet_withdraw_max_amount) || 1000000
    };
    updateAmountLimitFields();
    const minutes = Number(result.settings.corepay_payment_timer_minutes || 15);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) {
        throw new Error('The configured COREPAY timer is invalid.');
    }
    depositReminderSeconds = minutes * 60;
    depositSecondsRemaining = depositReminderSeconds;
    depositTimerDeadline = Date.now() + depositReminderSeconds * 1000;
    depositCountdown.textContent = formatCountdown(depositSecondsRemaining);
}

async function loadSavedPayoutAccounts() {
    const token = sessionToken();
    if (!token) return;
    const response = await fetch('/api/player/payout-accounts', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
    });
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.accounts)) {
        throw new Error(result.message || `Could not load saved payout accounts (HTTP ${response.status}).`);
    }
    result.accounts.forEach((account, index) => {
        savedPayoutAccountSelect.appendChild(new Option(
            `${account.provider_name} · ${account.holder_name} · ${account.account_number}`,
            String(index)
        ));
    });
    savedPayoutAccountSelect.dataset.accounts = JSON.stringify(result.accounts);
}

savedPayoutAccountSelect.addEventListener('change', () => {
    if (savedPayoutAccountSelect.value === '') return;
    let accounts = [];
    try {
        accounts = JSON.parse(savedPayoutAccountSelect.dataset.accounts || '[]');
    } catch (error) {
        console.error('Could not read the selected saved payout account:', error);
        document.getElementById('formStatus').textContent = 'Could not load the saved payout account. Enter details manually.';
        return;
    }
    const account = accounts[Number(savedPayoutAccountSelect.value)];
    if (!account) return;
    bankNameInput.value = account.provider_name;
    accountNumberInput.value = account.account_number;
    accountHolderInput.value = account.holder_name;
});

function formatCountdown(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainder = seconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
}

function updateDepositCountdown() {
    depositReminder.hidden = state.type !== 'deposit';
    if (state.type !== 'deposit') return;

    depositSecondsRemaining = Math.max(0, Math.ceil((depositTimerDeadline - Date.now()) / 1000));
    depositCountdown.textContent = formatCountdown(depositSecondsRemaining);
    if (depositSecondsRemaining > 0) return;

    depositSecondsRemaining = depositReminderSeconds;
    depositTimerDeadline = Date.now() + depositReminderSeconds * 1000;
    depositCountdown.textContent = formatCountdown(depositSecondsRemaining);
    showDepositReminder();
}

function showDepositReminder() {
    const agent = state.agents.find(item => item.id === state.agentId);
    const account = getSelectedPaymentAccount(agent);
    const steps = [
        agent && account
            ? `Send money to ${account.account_holder} at ${account.account_number} using ${paymentAccountName(account)}.`
            : 'Choose an available COREPAY recipient and one of their saved payment accounts.',
        `Pay the exact amount using ${selectedPaymentMethodName()}.`,
        'Enter the amount and attach a JPG or PNG receipt. A transaction ID is optional.',
        'Submit the request and wait for the agent to accept or reject it. Never share your PIN, password, or one-time code.'
    ];
    const list = document.getElementById('depositReminderSteps');
    list.replaceChildren(...steps.map(text => {
        const item = document.createElement('li');
        item.textContent = text;
        return item;
    }));
    depositReminderModal.hidden = false;
    document.getElementById('dismissDepositReminder').focus();
}

function paymentAccountName(account) {
    return account.provider === 'bank' ? account.bank_name : (METHOD_NAMES[account.provider] || account.provider);
}

function getSelectedPaymentAccount(agent = state.agents.find(item => item.id === state.agentId)) {
    if (!agent || !Array.isArray(agent.paymentAccounts)) return null;
    return agent.paymentAccounts.find(account => String(account.id) === methodSelect.value) || null;
}

function selectedPaymentMethodName() {
    const account = getSelectedPaymentAccount();
    return account ? paymentAccountName(account) : 'selected payment account';
}

function updatePaymentMethodOptions(agent) {
    const previousValue = methodSelect.value;
    methodSelect.replaceChildren();
    const accounts = agent && Array.isArray(agent.paymentAccounts) ? agent.paymentAccounts : [];
    if (!accounts.length) {
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Select a recipient first';
        methodSelect.appendChild(placeholder);
        methodSelect.disabled = true;
        return;
    }
    accounts.forEach(account => {
        const option = document.createElement('option');
        option.value = String(account.id);
        option.textContent = `${paymentAccountName(account)} · ${account.account_number}`;
        methodSelect.appendChild(option);
    });
    methodSelect.disabled = false;
    methodSelect.value = accounts.some(account => String(account.id) === previousValue)
        ? previousValue
        : String(accounts[0].id);
}

function closeDepositReminder() {
    depositReminderModal.hidden = true;
}

function resetDepositCountdown() {
    depositSecondsRemaining = depositReminderSeconds;
    depositTimerDeadline = Date.now() + depositReminderSeconds * 1000;
    depositCountdown.textContent = formatCountdown(depositSecondsRemaining);
}

function updateAmountLimitFields() {
    const deposit = state.type === 'deposit';
    const minimum = deposit ? walletPaymentLimits.depositMinimum : walletPaymentLimits.withdrawalMinimum;
    const maximum = deposit ? walletPaymentLimits.depositMaximum : walletPaymentLimits.withdrawalMaximum;
    amountInput.min = String(minimum);
    amountInput.max = String(maximum);
    if (!amountLimitsNote) return;

    const amount = Number(amountInput.value);
    const range = `${minimum.toLocaleString()}–${maximum.toLocaleString()} ETB`;
    const label = deposit ? 'deposit' : 'withdrawal';
    if (!amountInput.value) {
        amountLimitsNote.textContent = state.language === 'am'
            ? `የ${deposit ? 'ገቢ' : 'ወጪ'} ገደብ፦ ${range}።`
            : `${deposit ? 'Deposit' : 'Withdrawal'} limits: ${range}.`;
    } else if (amount < minimum) {
        amountLimitsNote.textContent = `The minimum ${label} is ${minimum.toLocaleString()} ETB.`;
    } else if (amount > maximum) {
        amountLimitsNote.textContent = `The maximum ${label} is ${maximum.toLocaleString()} ETB.`;
    } else {
        amountLimitsNote.textContent = `${deposit ? 'Deposit' : 'Withdrawal'} limits: ${range}.`;
    }
    amountLimitsNote.style.color = amountInput.value && (amount < minimum || amount > maximum)
        ? '#ff8078'
        : '#9aa3b5';
}

function setRequestType(type) {
    const previousType = state.type;
    state.type = type === 'withdraw' ? 'withdraw' : 'deposit';
    if (state.type === 'withdraw') {
        depositSecondsRemaining = Math.max(0, Math.ceil((depositTimerDeadline - Date.now()) / 1000));
        closeDepositReminder();
    } else {
        depositTimerDeadline = Date.now() + depositSecondsRemaining * 1000;
    }
    depositReminder.hidden = state.type !== 'deposit';
    state.guideStep = 0;
    if (previousType !== state.type) document.getElementById('responseEstimate').hidden = true;
    document.getElementById('requestType').value = state.type;
    document.getElementById('formTitle').textContent = state.type === 'deposit'
        ? 'Submit a deposit request'
        : 'Submit a withdrawal request';
    document.getElementById('formDescription').textContent = state.type === 'deposit'
        ? 'The wallet is credited only after the assigned agent accepts your request.'
        : 'Enter the bank or wallet and account holder for your payout. If accepted, the requested amount is deducted from your wallet and transferred to the assigned agent for payout.';
    document.getElementById('submitRequest').textContent = `Send ${state.type} request`;
    const isWithdraw = state.type === 'withdraw';
    document.getElementById('transactionField').hidden = isWithdraw;
    transactionIdInput.required = false;
    document.getElementById('receiptField').hidden = isWithdraw;
    receiptInput.required = !isWithdraw;
    document.getElementById('bankNameWrap').hidden = !isWithdraw;
    document.getElementById('accountNumberWrap').hidden = !isWithdraw;
    document.getElementById('accountHolderWrap').hidden = !isWithdraw;
    document.getElementById('savedPayoutAccountField').hidden = !isWithdraw;
    bankNameInput.required = isWithdraw;
    accountNumberInput.required = isWithdraw;
    accountHolderInput.required = isWithdraw;
    updateAmountLimitFields();
    document.querySelectorAll('.flow-tab').forEach(button => {
        const active = button.dataset.flow === state.type;
        button.classList.toggle('active', active);
        button.setAttribute('aria-selected', String(active));
    });
    updateAssistant();
    updateTransactionRequirement();
    updateInstructions();
}

function configureMasterAgentPayoutMode() {
    document.getElementById('corepayFlowTabs').hidden = true;
    document.getElementById('depositReminder').hidden = true;
    state.type = 'withdraw';
    document.body.classList.add('master-agent-payout-corepay');
    const grid = document.querySelector('.workflow-grid');
    const payoutWorkflow = document.getElementById('masterAgentPayoutWorkflow');
    grid.classList.add('master-payout-workflow');
    grid.insertBefore(payoutWorkflow, document.querySelector('.history-card'));
    payoutWorkflow.hidden = false;
    document.querySelector('.instructions').hidden = false;
    document.querySelector('.workflow-grid > .request-card:not(#masterAgentPayoutWorkflow)').hidden = true;
    document.querySelector('.history-card').hidden = false;
    document.querySelector('#requestHistoryTitle').textContent = 'Own Shop withdrawal history';
    document.querySelector('#requestHistoryTitle + p').textContent =
        'Your submitted withdrawal requests, Own Shop decisions, and payout details';
    document.getElementById('agentAvailabilityFilter').value = 'all';
    document.querySelector('#agentsCard .section-title p').textContent =
        'Select an online or offline Own Shop account shown below.';
    document.querySelector('#agentsCard .section-title h2').textContent = 'Own Shop accounts';
    document.getElementById('agentSearch').placeholder =
        'Search Own Shop name, bank, or account number';
    document.getElementById('assistantToggle').hidden = true;
    document.getElementById('assistantPanel').hidden = true;
    document.getElementById('corepayBackLink').href = '/agent/dashboard/index.html#withdrawals';
    document.getElementById('corepayBackLink').textContent = 'Back to Agent Dashboard';
    document.getElementById('corepayBrandLink').href = '/agent/dashboard/index.html';
    document.getElementById('corepayLogoLink').href = '/agent/dashboard/index.html#withdrawals';
    document.querySelector('.page-heading-copy .eyebrow').textContent = 'MASTER AGENT TRANSFER';
    document.querySelector('.page-heading-copy p:not(.eyebrow)').textContent =
        'Send a wallet withdrawal request to an online or offline Own Shop. Approval transfers the amount from your wallet to the Own Shop.';
}

async function loadMasterAgentPayoutOptions() {
    const recipientInput = document.getElementById('masterAgentPayoutRecipient');
    const selectedRecipient = document.getElementById('masterAgentPayoutSelectedRecipient');
    const availableBalance = document.getElementById('masterAgentPayoutAvailableBalance');
    const status = document.getElementById('masterAgentPayoutStatus');
    const submit = document.getElementById('masterAgentPayoutSubmit');
    submit.disabled = true;
    status.textContent = 'Checking Master Agent access and available wallet balance…';
    try {
        const sessionResponse = await fetch('/api/agent-portal/session', {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Accept: 'application/json' }
        });
        const session = await sessionResponse.json();
        if (!sessionResponse.ok || !session.success || !session.user) {
            throw new Error(session.message || 'Sign in to your Master Agent account to continue.');
        }
        if (session.user.role !== 'master_agent') {
            throw new Error('This withdrawal transfer is available to Master Agents only.');
        }

        const [recipientResponse, summaryResponse] = await Promise.all([
            fetch('/api/agent-portal/profit-payout/recipients', {
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { Accept: 'application/json' }
            }),
            fetch('/api/agent-portal/wallet/profit-summary', {
                credentials: 'same-origin',
                cache: 'no-store',
                headers: { Accept: 'application/json' }
            })
        ]);
        const recipientResult = await recipientResponse.json();
        const summaryResult = await summaryResponse.json();
        if (!recipientResponse.ok || !recipientResult.success || !Array.isArray(recipientResult.recipients)) {
            throw new Error(recipientResult.message || `Could not load Own Shops (${recipientResponse.status})`);
        }
        if (!summaryResponse.ok || !summaryResult.success || !summaryResult.summary) {
            throw new Error(summaryResult.message || `Could not load wallet balance (${summaryResponse.status})`);
        }

        masterAgentAvailableBalance = Number(summaryResult.summary.availableWalletBalance) || 0;
        availableBalance.textContent = `${masterAgentAvailableBalance.toLocaleString('en-ET', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })} ETB`;
        recipientInput.value = '';
        selectedRecipient.textContent = 'Select an Own Shop account card.';
        state.agents = recipientResult.recipients.map(recipient => ({
            id: Number(recipient.id),
            role: 'own_shop',
            is_online: recipient.is_online === true,
            fullname: recipient.fullname || '',
            username: recipient.username || '',
            phone: recipient.phone || '',
            paymentAccounts: Array.isArray(recipient.paymentAccounts) ? recipient.paymentAccounts : [],
            cashierOptions: []
        }));
        state.agentId = null;
        document.getElementById('agentAvailabilityFilter').value = 'all';
        renderAgents();
        submit.disabled = state.agents.length === 0 || masterAgentAvailableBalance < 10;
        status.textContent = recipientResult.recipients.length
            ? 'Select any online or offline Own Shop, confirm it, and enter an amount within your available wallet balance.'
            : 'No active Own Shop account is available right now.';
    } catch (error) {
        console.error('Could not prepare Master Agent COREPAY payout:', error);
        availableBalance.textContent = 'Unavailable';
        status.textContent = error.message || 'Could not load Master Agent payout details.';
        recipientInput.value = '';
        selectedRecipient.textContent = 'Own Shop account list unavailable.';
    }
}

async function loadMasterAgentPayoutHistory() {
    if (!masterAgentPayoutMode) return;
    const status = document.getElementById('requestHistoryStatus');
    const history = document.getElementById('requestHistory');
    status.textContent = 'Loading your withdrawal history…';
    try {
        const response = await fetch(
            `/api/agent-portal/profit-payout/requests?page=${state.payoutPage}&pageSize=${PAGE_SIZE}`,
            { credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } }
        );
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        state.payoutPage = Number(result.page) || 1;
        state.payoutTotalPages = Number(result.totalPages) || 1;
        history.replaceChildren();
        if (!result.requests.length) {
            const empty = document.createElement('p');
            empty.className = 'request-empty';
            empty.textContent = 'No Own Shop withdrawal requests yet.';
            history.appendChild(empty);
        } else {
            result.requests.forEach(request => {
                const card = document.createElement('article');
                card.className = 'customer-request';
                const heading = document.createElement('div');
                heading.className = 'customer-request-heading';
                const title = document.createElement('strong');
                title.textContent = `#${request.id} · Withdrawal · ${Number(request.amount).toLocaleString()} ETB`;
                const badge = document.createElement('span');
                badge.className = `request-status ${request.status}`;
                badge.textContent = request.status;
                heading.append(title, badge);
                card.appendChild(heading);
                const details = document.createElement('p');
                details.textContent =
                    `Own Shop: ${request.own_shop_full_name || request.own_shop_username || '—'} · ` +
                    `Method: ${METHOD_NAMES[request.method] || request.method} · ` +
                    `Bank/wallet: ${request.bank_name || '—'} · ` +
                    `Holder: ${request.account_holder || '—'} · ` +
                    `Account: ${request.account_number || '—'}`;
                card.appendChild(details);
                const submitted = document.createElement('p');
                submitted.textContent = `Submitted: ${request.created_at || '—'}`;
                card.appendChild(submitted);
                if (request.review_message) {
                    const review = document.createElement('p');
                    review.textContent = `Own Shop review: ${request.review_message}`;
                    card.appendChild(review);
                }
                history.appendChild(card);
            });
        }
        const nav = document.createElement('div');
        nav.className = 'request-pagination';
        const prev = document.createElement('button');
        prev.type = 'button';
        prev.textContent = 'Prev';
        prev.disabled = state.payoutPage <= 1;
        prev.addEventListener('click', () => {
            if (state.payoutPage > 1) {
                state.payoutPage -= 1;
                loadMasterAgentPayoutHistory();
            }
        });
        const pageInfo = document.createElement('span');
        pageInfo.textContent = `Page ${state.payoutPage} of ${state.payoutTotalPages}`;
        const next = document.createElement('button');
        next.type = 'button';
        next.textContent = 'Next';
        next.disabled = state.payoutPage >= state.payoutTotalPages;
        next.addEventListener('click', () => {
            if (state.payoutPage < state.payoutTotalPages) {
                state.payoutPage += 1;
                loadMasterAgentPayoutHistory();
            }
        });
        nav.append(prev, pageInfo, next);
        history.appendChild(nav);
        status.textContent = `${result.total || 0} withdrawal request(s).`;
    } catch (error) {
        console.error('Could not load Master Agent payout history:', error);
        status.textContent = `Could not load withdrawal history: ${error.message}`;
        history.replaceChildren();
    }
}

document.getElementById('masterAgentPayoutForm').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const recipientId = Number(form.elements.ownShopId.value);
    const amount = Number(form.elements.amount.value);
    const method = form.elements.method.value;
    const bankName = form.elements.bankName.value.trim();
    const accountHolder = form.elements.accountHolder.value.trim();
    const accountNumber = form.elements.accountNumber.value.trim();
    const status = document.getElementById('masterAgentPayoutStatus');
    const submit = document.getElementById('masterAgentPayoutSubmit');
    if (!Number.isSafeInteger(recipientId) || recipientId < 1 || !bankName ||
        !accountHolder || !accountNumber ||
        !Number.isFinite(amount) || amount < 10 || amount > 1000000 ||
        Math.round(amount * 100) !== amount * 100) {
        status.textContent = 'Select an Own Shop and enter the bank/wallet name, holder name, account number, and amount from 10 ETB to 1,000,000 ETB.';
        return;
    }
    if (amount > masterAgentAvailableBalance) {
        status.textContent = `The request exceeds your available wallet balance of ${masterAgentAvailableBalance.toFixed(2)} ETB.`;
        return;
    }
    const selectedRecipient = document.getElementById('masterAgentPayoutSelectedRecipient');
    const recipientName = selectedRecipient ? selectedRecipient.textContent.replace(/^Selected:\s*/, '') : 'the selected Own Shop';
    const confirmed = typeof window.confirmAction === 'function'
        ? await window.confirmAction(`Send ${amount.toFixed(2)} ETB to ${recipientName}? The request reserves this amount until the Own Shop approves or rejects it.`, {
            kind: 'primary',
            confirmLabel: 'Confirm and send'
        })
        : window.confirm(`Send ${amount.toFixed(2)} ETB to ${recipientName}?`);
    if (!confirmed) {
        status.textContent = 'Sending cancelled. Confirm a recipient and amount to continue.';
        return;
    }
    submit.disabled = true;
    status.textContent = 'Sending withdrawal request to the Own Shop…';
    try {
        const response = await fetch('/api/agent-portal/profit-payout/requests', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ ownShopId: recipientId, amount, method, bankName, accountHolder, accountNumber })
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        form.elements.amount.value = '';
        form.elements.bankName.value = '';
        form.elements.accountHolder.value = '';
        form.elements.accountNumber.value = '';
        status.textContent =
            `Request #${result.requestId} sent. When approved, the amount will be deducted from your Master Agent wallet and credited to the Own Shop.`;
        await loadMasterAgentPayoutOptions();
        await loadMasterAgentPayoutHistory();
    } catch (error) {
        console.error('Could not submit Master Agent COREPAY payout:', error);
        status.textContent = error.message || 'Could not submit the wallet withdrawal request.';
        submit.disabled = false;
    }
});

function renderAgents() {
    agentList.replaceChildren();
    if (!state.agents.length) {
        agentStatus.textContent = onlineOwnShopOnly
            ? 'No Own Shop recipient is available. Refresh this page later to try again.'
            : masterAgentPayoutMode
                ? 'No active Own Shop accounts are available.'
                : 'No agents are online right now. Refresh this page later to try again.';
        state.agentId = null;
        updatePaymentMethodOptions(null);
        updateInstructions();
        return;
    }
    const query = document.getElementById('agentSearch').value.trim().toLocaleLowerCase();
    const availability = document.getElementById('agentAvailabilityFilter').value;
    const visibleAgents = state.agents.filter(agent =>
        (availability === 'all' ||
            (availability === 'online'
                ? agent.is_online !== false || agent.role === 'own_shop'
                : agent.is_online === false)) &&
        (!query || [
            agent.fullname,
            agent.username,
            agent.phone,
            ...agent.paymentAccounts.flatMap(account =>
                [account.account_holder, account.bank_name, account.account_number, paymentAccountName(account)])
        ].some(value => String(value || '').toLocaleLowerCase().includes(query)))
    );
    if (state.agentId && !visibleAgents.some(agent =>
        agent.id === state.agentId && (agent.is_online !== false || agent.role === 'own_shop')
    )) {
        state.agentId = null;
        document.getElementById('responseEstimate').hidden = true;
    }
    if (!visibleAgents.length) {
        agentStatus.textContent = 'No recipients match your search.';
        updatePaymentMethodOptions(null);
        updateInstructions();
        return;
    }
    const selectedAgent = visibleAgents.find(agent => agent.id === state.agentId) || null;
    cashierSelect.replaceChildren(new Option('Send to agent', ''));
    const cashierOptions = selectedAgent && Array.isArray(selectedAgent.cashierOptions)
        ? selectedAgent.cashierOptions
        : [];
    cashierField.hidden = !cashierOptions.length;
    cashierOptions.forEach(cashier => {
        cashierSelect.add(new Option(`${cashier.full_name} · @${cashier.username}`, String(cashier.id)));
    });
    if (cashierOptions.some(cashier => String(cashier.id) === String(state.cashierId))) {
        cashierSelect.value = String(state.cashierId);
    } else {
        state.cashierId = null;
        cashierSelect.value = '';
    }
    updatePaymentMethodOptions(selectedAgent);
    const onlineCount = visibleAgents.filter(agent => agent.is_online !== false).length;
    const offlineCount = visibleAgents.length - onlineCount;
    agentStatus.textContent = `${visibleAgents.length} matching recipient${visibleAgents.length === 1 ? '' : 's'} · ${onlineCount} online · ${offlineCount} offline.`;
    visibleAgents.forEach(agent => {
        const card = document.createElement('article');
        card.className = `agent-card${agent.id === state.agentId ? ' selected' : ''}`;

        const details = document.createElement('div');
        details.className = 'agent-details';

        const nameRow = document.createElement('div');
        nameRow.className = 'agent-name-row';
        const name = document.createElement('strong');
        name.textContent = masterAgentPayoutMode
            ? (agent.fullname || agent.username
                ? `${agent.fullname || 'Own Shop'}${agent.username ? ` · @${agent.username}` : ''}`
                : 'Own Shop account')
            : 'COREPAY payment recipient';
        const verified = document.createElement('span');
        verified.className = 'recipient-verified-badge';
        verified.textContent = '✓';
        verified.setAttribute('role', 'img');
        verified.setAttribute('aria-label', 'Verified');
        verified.title = 'Verified';
        nameRow.append(name, verified);
        const protectedPartner = document.createElement('span');
        protectedPartner.className = 'recipient-protected-badge';
        const shield = document.createElement('span');
        shield.className = 'recipient-protected-icon';
        shield.setAttribute('aria-hidden', 'true');
        shield.textContent = '✓';
        protectedPartner.append(shield, document.createTextNode('Protected & Guaranteed by Partner'));
        nameRow.appendChild(protectedPartner);
        const online = document.createElement('span');
        online.className = 'online-indicator';
        const isOnline = agent.is_online !== false;
        online.textContent = isOnline ? 'Online' : 'Offline';
        if (!isOnline) online.classList.add('offline-indicator');
        nameRow.appendChild(online);

        const paymentAccounts = document.createElement('div');
        paymentAccounts.className = 'recipient-payment-accounts';
        agent.paymentAccounts.forEach(account => {
            const detail = document.createElement('span');
            detail.textContent = `${paymentAccountName(account)} · ${account.account_holder} · ${account.account_number}`;
            paymentAccounts.appendChild(detail);
        });
        details.append(nameRow, paymentAccounts);

        const select = document.createElement('button');
        select.type = 'button';
        const canSelect = isOnline || agent.role === 'own_shop';
        select.disabled = !canSelect;
        select.textContent = masterAgentPayoutMode
            ? agent.id === state.agentId
                ? `Selected · ${isOnline ? 'Online' : 'Offline'}`
                : `Select Own Shop · ${isOnline ? 'Online' : 'Offline'}`
            : !isOnline
                ? agent.id === state.agentId ? 'Selected · Offline' : 'Select offline shop'
                : agent.id === state.agentId ? 'Selected' : 'Select agent';
        select.setAttribute('aria-pressed', String(canSelect && agent.id === state.agentId));
        if (!isOnline && !canSelect) {
            select.setAttribute('aria-label', 'COREPAY recipient is offline');
        }
        select.addEventListener('click', () => {
            if (!canSelect) return;
            state.agentId = agent.id;
            if (masterAgentPayoutMode) {
                const recipientInput = document.getElementById('masterAgentPayoutRecipient');
                const selectedRecipient = document.getElementById('masterAgentPayoutSelectedRecipient');
                const submit = document.getElementById('masterAgentPayoutSubmit');
                recipientInput.value = String(agent.id);
                const name = agent.fullname || agent.username || 'Own Shop';
                selectedRecipient.textContent =
                    `Selected: ${name} · ${agent.is_online !== false ? 'Online' : 'Offline'}`;
                submit.disabled = masterAgentAvailableBalance < 10;
            }
            state.cashierId = Array.isArray(agent.cashierOptions) && agent.cashierOptions.length
                ? agent.cashierOptions[0].id
                : null;
            updatePaymentMethodOptions(agent);
            document.getElementById('responseEstimate').hidden = true;
            formStatus.textContent = '';
            renderAgents();
            updateInstructions();
        });

        card.append(details, select);
        agentList.appendChild(card);
    });
    updateInstructions();
}

cashierSelect.addEventListener('change', () => {
    const agent = state.agents.find(item => item.id === state.agentId);
    const cashier = (agent && agent.cashierOptions || [])
        .find(item => String(item.id) === cashierSelect.value);
    state.cashierId = cashier ? cashier.id : null;
});

async function loadAgents() {
    agentStatus.textContent = onlineOwnShopOnly
        ? 'Finding the Own Shop…'
        : 'Finding online agents…';
    try {
        const token = sessionToken();
        const query = onlineOwnShopOnly ? '?recipientRule=online-own-shop' : '';
        const response = await fetch(`/api/corepay/agents${query}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                Accept: 'application/json',
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.agents)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        state.agents = result.agents.filter(agent =>
            Number.isSafeInteger(Number(agent.id)) && Array.isArray(agent.paymentAccounts) &&
            agent.paymentAccounts.length > 0 &&
            (!onlineOwnShopOnly || agent.role === 'own_shop')
        );
        renderAgents();
    } catch (error) {
        console.error('Could not load COREPAY agents:', error);
        agentStatus.textContent = `Could not load agents: ${error.message}`;
        agentList.replaceChildren();
    }
}

function updateInstructions() {
    const agent = state.agents.find(item => item.id === state.agentId);
    const account = getSelectedPaymentAccount(agent);
    const heading = document.getElementById('instructionsTitle');
    const paymentHighlight = document.getElementById('corepayRecipientPaymentHighlight');
    const paymentLabel = document.getElementById('corepayRecipientPaymentLabel');
    const paymentName = document.getElementById('corepayRecipientPaymentName');
    const paymentMethod = document.getElementById('corepayRecipientPaymentMethod');
    if (masterAgentPayoutMode) {
        if (heading) heading.textContent = agent
            ? `Send withdrawal to ${agent.fullname || agent.username || 'the selected Own Shop'}`
            : 'Select an Own Shop account';
        const list = document.querySelector('.instructions ol');
        if (list) {
            const selectedName = agent ? (agent.fullname || agent.username || 'the selected Own Shop') : 'an Own Shop';
            const selectedStatus = agent
                ? (agent.is_online !== false ? 'Online' : 'Offline')
                : '';
            list.replaceChildren(
                ['Select an online or offline Own Shop account card.',
                 `The selected recipient is ${selectedName}${selectedStatus ? ` · ${selectedStatus}` : ''}.`,
                 'Choose the payout method and enter the withdrawal amount.',
                 'Confirm the request. It reserves the amount until the Own Shop accepts or rejects it.']
                    .map(text => {
                        const item = document.createElement('li');
                        item.textContent = text;
                        return item;
                    })
            );
        }
        if (paymentHighlight && paymentLabel && paymentName && recipientAccountElement && paymentMethod) {
            paymentHighlight.hidden = !agent || !account;
            if (agent && account) {
                paymentLabel.textContent = 'SELECTED OWN SHOP';
                paymentName.textContent = agent.fullname || agent.username || 'Own Shop';
                recipientAccountElement.textContent = account.account_number;
                paymentMethod.textContent = `PAYMENT ACCOUNT: ${paymentAccountName(account)} · ${account.account_holder}`;
            }
        }
        return;
    }
    if (paymentHighlight && paymentLabel && paymentName && recipientAccountElement && paymentMethod) {
        paymentHighlight.hidden = !agent || !account;
        if (agent && account) {
            paymentHighlight.classList.remove('recipient-payment-highlight-pulse');
            void paymentHighlight.offsetWidth;
            paymentHighlight.classList.add('recipient-payment-highlight-pulse');
            paymentLabel.textContent = state.type === 'deposit'
                ? 'SEND MONEY TO THIS ACCOUNT'
                : 'SELECTED COREPAY PAYMENT ACCOUNT';
            paymentName.textContent = account.account_holder;
            recipientAccountElement.textContent = account.account_number;
            paymentMethod.textContent = state.type === 'deposit'
                ? `PAYMENT METHOD: ${paymentAccountName(account)}`
                : `PAYOUT METHOD: ${paymentAccountName(account)}`;
        }
    }
    if (heading) {
        heading.textContent = agent
            ? agent.is_online === false
                ? 'COREPAY request for the offline Own Shop'
                : state.type === 'deposit'
                    ? `Send ${selectedPaymentMethodName()} payment`
                    : 'Request a COREPAY withdrawal'
            : 'Select an available COREPAY recipient';
    }
    const list = document.querySelector('.instructions ol');
    if (!list) return;
    const steps = [
        agent && account && state.type === 'deposit' && agent.is_online === false
            ? 'The Own Shop is offline. Do not send money yet; wait until it is online before paying.'
            : agent && account && state.type === 'deposit'
                ? `Send money to ${account.account_holder} at ${account.account_number} using ${paymentAccountName(account)}.` :
            agent && state.type === 'withdraw' && agent.is_online === false
                ? 'The Own Shop is offline. You may submit a withdrawal request for review when it comes online.'
                : agent && state.type === 'withdraw'
                    ? `Your withdrawal will be handled by the selected recipient. Confirm the payout method, ${selectedPaymentMethodName()}, before submitting.`
                    : 'Select an available recipient before making a payment.',
        agent && account && state.type === 'deposit' && agent.is_online === false
            ? 'Wait until the Own Shop is online before sending money.'
            : state.type === 'deposit'
                ? `Pay the exact amount using ${selectedPaymentMethodName()}.`
                : `Enter your payout details and use ${selectedPaymentMethodName()} as the requested payout method.`,
        state.type === 'withdraw'
            ? 'Enter the bank or wallet name, account or wallet number, and account holder name for the payout.'
            : 'Return here, enter the amount, and attach a JPG/PNG receipt. A transaction ID is optional.',
        state.type === 'withdraw' && agent
            ? `Submit the request and wait for the recipient to review it${agent.is_online === false ? ' when the Own Shop is back online' : ''}. If accepted, your requested amount is deducted from your wallet and paid to the payout account you provided.`
            : agent && agent.is_online === false
            ? 'Submit the request for review when the Own Shop is back online.'
            : 'Submit the request and wait for the selected agent to review it.'
    ];
    list.replaceChildren(...steps.map((text, index) => {
        const item = document.createElement('li');
        if (index === 0 && agent) {
            item.className = 'payment-instruction-highlight';
            const instruction = document.createElement('div');
            instruction.className = 'payment-instruction-card';
            const heading = document.createElement('span');
            heading.className = 'payment-instruction-heading';
            heading.textContent = state.type === 'deposit' ? 'SEND MONEY TO' : 'COREPAY PAYMENT ACCOUNT';
            const name = document.createElement('strong');
            name.className = 'payment-instruction-name';
            name.textContent = account ? account.account_holder : 'Select a saved payment account';
            const accountNumber = document.createElement('strong');
            accountNumber.className = 'payment-instruction-phone';
            accountNumber.textContent = account ? account.account_number : '';
            const provider = document.createElement('strong');
            provider.className = 'payment-instruction-provider';
            provider.textContent = `${state.type === 'deposit' ? 'PAYMENT PROVIDER' : 'PAYOUT PROVIDER'}: ${account ? paymentAccountName(account) : selectedPaymentMethodName()}`;
            instruction.append(heading, name, accountNumber, provider);
            const status = document.createElement('span');
            status.className = `payment-instruction-status${agent.is_online === false ? ' is-offline' : ''}`;
            status.textContent = agent.is_online === false ? 'Own Shop is OFFLINE' : 'Recipient is ONLINE';
            instruction.appendChild(status);
            item.replaceChildren(instruction);
        } else {
            if (onlineOwnShopOnly && index === 1) item.className = 'payment-instruction-step-secondary';
            item.textContent = text;
        }
        return item;
    }));
}

function updateTransactionRequirement() {
    transactionIdInput.placeholder = state.language === 'am'
        ? 'የክፍያ ማጣቀሻ (አማራጭ)'
        : 'Payment reference (optional)';
    transactionIdInput.removeAttribute('aria-required');
    transactionIdInput.required = false;
    receiptInput.required = state.type === 'deposit';
}

function updateAssistant() {
    const steps = assistantSteps[state.type];
    document.getElementById('assistantContent').textContent = steps[state.guideStep];
    document.getElementById('assistantNext').textContent =
        state.guideStep === steps.length - 1 ? 'Start again' : 'Next step';
}

function readReceipt(file) {
    if (!file) return Promise.resolve('');
    if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 1_500_000) {
        return Promise.reject(new Error('Choose a JPG or PNG screenshot smaller than 1.5 MB.'));
    }
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve(String(reader.result || '')));
        reader.addEventListener('error', () => reject(new Error('Could not read the selected screenshot.')));
        reader.readAsDataURL(file);
    });
}

function renderRequestPagination() {
    const history = document.getElementById('requestHistory');
    const totalPages = Math.max(1, Number(state.requestTotalPages) || 1);
    const currentPage = Math.min(Math.max(1, Number(state.requestPage) || 1), totalPages);

    const nav = document.createElement('div');
    nav.className = 'request-pagination';

    const prev = document.createElement('button');
    prev.type = 'button';
    prev.textContent = 'Prev';
    prev.disabled = currentPage <= 1;
    prev.addEventListener('click', () => {
        if (state.requestPage > 1) {
            state.requestPage -= 1;
            loadMyRequests();
        }
    });

    const pageInfo = document.createElement('span');
    pageInfo.textContent = `Page ${currentPage} of ${totalPages}`;

    const next = document.createElement('button');
    next.type = 'button';
    next.textContent = 'Next';
    next.disabled = currentPage >= totalPages;
    next.addEventListener('click', () => {
        if (state.requestPage < totalPages) {
            state.requestPage += 1;
            loadMyRequests();
        }
    });

    nav.append(prev, pageInfo, next);
    history.appendChild(nav);
}

function renderRequestCards(requests) {
    const history = document.getElementById('requestHistory');
    history.replaceChildren();

    if (!requests.length) {
        const empty = document.createElement('p');
        empty.className = 'request-empty';
        empty.textContent = 'No COREPAY requests yet.';
        history.appendChild(empty);
        return;
    }

    requests.forEach(request => {
        const card = document.createElement('article');
        card.className = 'customer-request';

        const heading = document.createElement('div');
        heading.className = 'customer-request-heading';

        const title = document.createElement('strong');
        title.textContent = `#${request.id} · ${request.type} · ${Number(request.amount).toLocaleString()} ETB`;

        const badge = document.createElement('span');
        badge.className = `request-status ${request.status}`;
        badge.textContent = request.refunded_at ? 'refunded by Root' : request.status;
        heading.append(title, badge);
        card.appendChild(heading);

        const details = document.createElement('p');
        const paymentAccount = request.type === 'deposit' && request.account_number
            ? ` · Payment account: ${request.bank_name || String(request.method).toUpperCase()} · ${request.account_holder || '—'} · ${request.account_number}`
            : '';
        details.textContent = `${String(request.method).toUpperCase()}${paymentAccount} · Submitted: ${request.created_at || '—'}`;
        card.appendChild(details);
        if (request.refunded_at) {
            const notice = document.createElement('div');
            notice.className = 'corepay-refund-notice';
            notice.setAttribute('role', 'alert');
            notice.textContent = `Root refunded this withdrawal. Reason: ${request.refund_reason || 'No reason provided.'}`;
            card.appendChild(notice);
        }

        const meta = document.createElement('p');
        meta.textContent = request.type === 'withdraw'
            ? `Payout bank/wallet: ${request.bank_name || '—'} · Account/wallet number: ${request.account_number || '—'} · Account holder: ${request.account_holder || '—'}${request.transaction_id ? ` · Payout transaction ID: ${request.transaction_id}` : ''}`
            : `Transaction ID: ${request.transaction_id || '—'}`;
        card.appendChild(meta);
        if (request.type === 'withdraw') {
            const breakdown = document.createElement('dl');
            breakdown.className = 'withdrawal-breakdown';
            const rows = [[
                request.status === 'accepted' ? 'Amount deducted from wallet' :
                    request.status === 'rejected' ? 'Wallet deduction' : 'Amount deducted if accepted',
                request.status === 'rejected' ? 'Not deducted' : `${Number(request.amount).toFixed(2)} ETB`
            ]];
            rows.forEach(([label, value]) => {
                const row = document.createElement('div');
                row.className = 'withdrawal-breakdown-row';
                const term = document.createElement('dt');
                term.textContent = label;
                const amount = document.createElement('dd');
                amount.textContent = value;
                row.append(term, amount);
                breakdown.appendChild(row);
            });
            card.appendChild(breakdown);
        }

        if (request.has_receipt && (request.type === 'deposit' || request.status === 'accepted')) {
            const receiptButton = document.createElement('button');
            receiptButton.type = 'button';
            receiptButton.className = 'secondary-button';
            receiptButton.textContent = request.type === 'withdraw'
                ? `View payout receipt${request.receipt_mime === 'application/pdf' ? ' (PDF)' : ''}`
                : 'View deposit receipt';
            receiptButton.addEventListener('click', () => openCustomerReceipt(request.id, receiptButton));
            card.appendChild(receiptButton);
        } else if (request.type === 'deposit') {
            const emptyText = document.createElement('p');
            emptyText.textContent = 'No receipt uploaded';
            card.appendChild(emptyText);
        }

        [
            ['Agent message', request.latest_agent_message],
            ['Root message', request.latest_root_message]
        ].forEach(([label, text]) => {
            if (!text) return;
            const message = document.createElement('p');
            message.className = 'customer-request-message';
            message.textContent = `${label}: ${text}`;
            card.appendChild(message);
        });
        if (request.type === 'withdraw') {
            const actions = document.createElement('div');
            actions.className = 'customer-request-actions';
            [['Message agent', 'agent'], ['Message Root', 'root']].forEach(([label, recipientRole]) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'secondary-button';
                button.textContent = label;
                button.addEventListener('click', () => openCustomerCorepayConversation(request.id, recipientRole));
                actions.appendChild(button);
            });
            card.appendChild(actions);
        }

        history.appendChild(card);
    });

    renderRequestPagination();
}

function openCustomerCorepayConversation(requestId, recipientRole) {
    if (customerConversationRefreshTimer) window.clearInterval(customerConversationRefreshTimer);
    const modal = document.getElementById('customerCorepayConversationModal');
    const title = document.getElementById('customerCorepayConversationTitle');
    const form = document.getElementById('customerCorepayConversationForm');
    if (!modal || !title || !form) return;
    modal.dataset.requestId = String(requestId);
    modal.dataset.recipientRole = recipientRole;
    title.textContent = `Messages with ${recipientRole === 'root' ? 'Root' : 'agent'} · Request #${requestId}`;
    document.getElementById('customerCorepayConversationInput').value = '';
    document.getElementById('customerCorepayConversationStatus').textContent = '';
    modal.hidden = false;
    form.onsubmit = event => {
        event.preventDefault();
        sendCustomerCorepayMessage();
    };
    loadCustomerCorepayMessages(requestId);
    customerConversationRefreshTimer = window.setInterval(() => {
        if (!modal.hidden) loadCustomerCorepayMessages(requestId);
    }, 5000);
}

function closeCustomerCorepayConversation() {
    const modal = document.getElementById('customerCorepayConversationModal');
    if (modal) modal.hidden = true;
    if (customerConversationRefreshTimer) {
        window.clearInterval(customerConversationRefreshTimer);
        customerConversationRefreshTimer = null;
    }
}

async function loadCustomerCorepayMessages(requestId) {
    const list = document.getElementById('customerCorepayConversationList');
    if (!list) return;
    const token = sessionToken();
    if (!token) {
        list.textContent = 'Sign in again to view messages.';
        return;
    }
    list.textContent = 'Loading messages…';
    try {
        const response = await fetch(`/api/corepay/requests/${requestId}/messages`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.messages)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }
        list.replaceChildren();
        if (!result.messages.length) {
            list.textContent = 'No messages yet.';
            return;
        }
        result.messages.forEach(message => {
            const item = document.createElement('article');
            item.className = `corepay-message-bubble${message.sender_role === 'customer' ? ' is-sent' : ''}`;
            const heading = document.createElement('strong');
            const sender = message.sender_role === 'customer'
                ? 'You'
                : message.sender_role === 'agent' ? 'COREPAY Agent' : 'COREPAY Support';
            heading.textContent = `${sender} · ${message.sender_role} → ${message.recipient_role}`;
            const text = document.createElement('p');
            text.textContent = message.message;
            const time = document.createElement('time');
            time.textContent = message.created_at || '';
            item.append(heading, text, time);
            list.appendChild(item);
        });
        list.scrollTop = list.scrollHeight;
    } catch (error) {
        console.error('Could not load COREPAY messages:', error);
        list.textContent = `Could not load messages: ${error.message}`;
    }
}

async function sendCustomerCorepayMessage() {
    const modal = document.getElementById('customerCorepayConversationModal');
    const requestId = Number(modal && modal.dataset.requestId);
    const recipientRole = modal && modal.dataset.recipientRole;
    const input = document.getElementById('customerCorepayConversationInput');
    const status = document.getElementById('customerCorepayConversationStatus');
    const button = document.getElementById('customerCorepayConversationSend');
    const message = input ? input.value.trim() : '';
    const token = sessionToken();
    if (!requestId || !message || !token) return;
    button.disabled = true;
    try {
        const response = await fetch(`/api/corepay/requests/${requestId}/messages`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Accept: 'application/json' },
            body: JSON.stringify({ recipientRole, message })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || `Request failed (${response.status})`);
        input.value = '';
        status.textContent = 'Message sent.';
        await loadCustomerCorepayMessages(requestId);
    } catch (error) {
        console.error('Could not send COREPAY message:', error);
        status.textContent = `Could not send message: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

async function openCustomerReceipt(requestId, button) {
    const token = sessionToken();
    if (!token) {
        document.getElementById('requestHistoryStatus').textContent = 'Sign in again to view this receipt.';
        return;
    }
    button.disabled = true;
    try {
        const response = await fetch(`/api/corepay/requests/${encodeURIComponent(requestId)}/receipt`, {
            credentials: 'same-origin',
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!response.ok) throw new Error(`Receipt request failed (${response.status})`);
        closeCustomerReceipt();
        customerReceiptObjectUrl = URL.createObjectURL(await response.blob());
        const modal = document.getElementById('customerReceiptModal');
        const image = document.getElementById('customerReceiptImage');
        const pdf = document.getElementById('customerReceiptPdf');
        const contentType = response.headers.get('Content-Type') || '';
        if (contentType.includes('pdf')) {
            image.hidden = true;
            pdf.hidden = false;
            pdf.src = customerReceiptObjectUrl;
        } else {
            pdf.hidden = true;
            image.hidden = false;
            image.src = customerReceiptObjectUrl;
        }
        modal.hidden = false;
    } catch (error) {
        document.getElementById('requestHistoryStatus').textContent = `Could not open receipt: ${error.message}`;
    } finally {
        button.disabled = false;
    }
}

function closeCustomerReceipt() {
    const modal = document.getElementById('customerReceiptModal');
    const image = document.getElementById('customerReceiptImage');
    const pdf = document.getElementById('customerReceiptPdf');
    if (modal) modal.hidden = true;
    if (image) image.removeAttribute('src');
    if (pdf) pdf.src = 'about:blank';
    if (customerReceiptObjectUrl) {
        URL.revokeObjectURL(customerReceiptObjectUrl);
        customerReceiptObjectUrl = null;
    }
}

async function loadMyRequests() {
    const status = document.getElementById('requestHistoryStatus');
    const history = document.getElementById('requestHistory');
    if (!sessionToken()) {
        status.textContent = 'Sign in to see your COREPAY request history.';
        history.replaceChildren();
        return;
    }

    status.textContent = 'Loading your COREPAY requests…';
    try {
        const response = await fetch(`/api/corepay/my-requests?page=${state.requestPage}&limit=${PAGE_SIZE}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
                Authorization: `Bearer ${sessionToken()}`,
                Accept: 'application/json'
            }
        });
        const result = await response.json();
        if (!response.ok || !result.success || !Array.isArray(result.requests)) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }

        state.requestPage = Number(result.page) || state.requestPage || 1;
        state.requestTotalPages = Number(result.totalPages) || 1;
        renderRequestCards(result.requests);

        const total = Number(result.total || 0);
        status.textContent = total
            ? `Showing ${result.requests.length} of ${total} request(s) for your account.`
            : 'No COREPAY requests yet.';
    } catch (error) {
        console.error('Could not load COREPAY request history:', error);
        status.textContent = `Could not load your requests: ${error.message}`;
        history.replaceChildren();
    }
}

document.querySelectorAll('.flow-tab').forEach(button => {
    button.addEventListener('click', () => setRequestType(button.dataset.flow));
});
document.getElementById('closeDepositReminder').addEventListener('click', closeDepositReminder);
document.getElementById('dismissDepositReminder').addEventListener('click', closeDepositReminder);
depositReminderModal.addEventListener('click', event => {
    if (event.target === depositReminderModal) closeDepositReminder();
});
depositReminderModal.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeDepositReminder();
});

methodSelect.addEventListener('change', () => {
    updateInstructions();
    updateTransactionRequirement();
});
transactionIdInput.addEventListener('input', updateTransactionRequirement);
receiptInput.addEventListener('change', updateTransactionRequirement);

document.getElementById('refreshAgents').addEventListener('click', loadAgents);
document.getElementById('agentSearch').addEventListener('input', renderAgents);
document.getElementById('agentAvailabilityFilter').addEventListener('change', renderAgents);
document.getElementById('languageToggle').addEventListener('click', () => {
    state.language = state.language === 'en' ? 'am' : 'en';
    localStorage.setItem('corepayLanguage', state.language);
    localStorage.setItem('selectedLanguage', state.language);
    localStorage.setItem('siteLanguage', state.language);
    applyLanguage();
});
document.getElementById('refreshRequests').addEventListener('click', () => {
    state.requestPage = 1;
    if (masterAgentPayoutMode) {
        state.payoutPage = 1;
        loadMasterAgentPayoutHistory();
    } else {
        loadMyRequests();
    }
});

document.getElementById('assistantToggle').addEventListener('click', event => {
    const panel = document.getElementById('assistantPanel');
    panel.hidden = !panel.hidden;
    event.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
});

document.getElementById('assistantClose').addEventListener('click', () => {
    document.getElementById('assistantPanel').hidden = true;
    document.getElementById('assistantToggle').setAttribute('aria-expanded', 'false');
});

document.getElementById('assistantNext').addEventListener('click', () => {
    const steps = assistantSteps[state.type];
    state.guideStep = (state.guideStep + 1) % steps.length;
    updateAssistant();
});

const corepayForm = document.getElementById('corepayForm');
const responseEstimate = document.getElementById('responseEstimate');
corepayForm.addEventListener('input', event => {
    responseEstimate.hidden = true;
    if (event.target === amountInput) updateAmountLimitFields();
});
corepayForm.addEventListener('change', () => { responseEstimate.hidden = true; });
corepayForm.addEventListener('submit', async event => {
    event.preventDefault();
    responseEstimate.hidden = true;
    formStatus.classList.remove('submission-confirmation');
    if (!sessionToken()) {
        formStatus.textContent = 'Please sign in again before sending a COREPAY request.';
        return;
    }
    const selectedAgent = state.agents.find(agent => agent.id === state.agentId);
    const selectedAccount = getSelectedPaymentAccount(selectedAgent);
    if (!selectedAgent || (onlineOwnShopOnly
        ? selectedAgent.role !== 'own_shop'
        : selectedAgent.is_online === false && selectedAgent.role !== 'own_shop')) {
        formStatus.textContent = 'Choose an available COREPAY recipient first.';
        return;
    }
    if (!selectedAccount) {
        formStatus.textContent = 'Choose one of the recipient’s saved payment accounts.';
        methodSelect.focus();
        return;
    }

    const amount = Number(amountInput.value);
    const minimum = Number(amountInput.min);
    const maximum = Number(amountInput.max);
    if (!Number.isFinite(amount) || amount < minimum || amount > maximum) {
        formStatus.textContent = `Enter an amount from ${minimum.toLocaleString()} ETB to ${maximum.toLocaleString()} ETB.`;
        return;
    }

    const hasReceipt = Boolean(receiptInput.files && receiptInput.files[0]);
    const transactionIdValue = transactionIdInput.value.trim();
    if (state.type === 'deposit' && !hasReceipt) {
        formStatus.textContent = 'Upload a JPG or PNG receipt before sending the request.';
        receiptInput.focus();
        return;
    }
    if (state.type === 'withdraw' && (!bankNameInput.value.trim() || !accountNumberInput.value.trim() || !accountHolderInput.value.trim())) {
        formStatus.textContent = 'Enter the bank or wallet name, account or wallet number, and account holder name for your payout.';
        return;
    }

    const recipientName = `${selectedAccount.account_holder} · ${paymentAccountName(selectedAccount)} · ${selectedAccount.account_number}`;
    let confirmation = state.language === 'am'
        ? `እባክዎ ያረጋግጡ፦ ይህን ${state.type === 'deposit' ? 'የገቢ' : 'የወጪ'} ጥያቄ ወደ ${recipientName} (${selectedAgent.phone}) ማስገባት ይፈልጋሉ?${selectedAgent.is_online === false ? '\nተቀባዩ ከመስመር ውጭ ነው፤ ጥያቄው በኋላ ይገመገማል።' : ''}`
        : `Confirm sending this ${state.type} request to the selected COREPAY account (${recipientName})?${selectedAgent.is_online === false ? '\nThis recipient is offline; the request will be reviewed later.' : ''}`;
    if (state.language === 'am') {
        confirmation = `የCOREPAY መለያ ቁጥር ${recipientName} መጠቀም ይፈልጋሉ?`;
    }
    if (!(await window.confirmAction(confirmation, { kind: 'warning', confirmLabel: 'Submit request' }))) return;
    const estimate = responseEstimate;
    estimate.textContent = `Estimated response time: ${responseEstimateConfig.minDays}–${responseEstimateConfig.maxDays} days after confirmation. This is an estimate, not a guarantee.`;
    translateTree(estimate);
    estimate.hidden = false;

    const submit = document.getElementById('submitRequest');
    submit.disabled = true;
    formStatus.textContent = 'Submitting your request…';

    try {
        const receipt = state.type === 'deposit' ? await readReceipt(receiptInput.files[0]) : '';
        const response = await fetch('/api/corepay/requests', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Authorization: `Bearer ${sessionToken()}`,
                'Content-Type': 'application/json',
                Accept: 'application/json'
            },
            body: JSON.stringify({
                type: state.type,
                amount,
                agentId: state.agentId,
                ...(state.cashierId ? { cashierId: state.cashierId } : {}),
                paymentAccountId: selectedAccount.id,
                ...(onlineOwnShopOnly ? { recipientRule: 'online-own-shop' } : {}),
                transactionId: state.type === 'deposit' ? transactionIdValue : '',
                bankName: bankNameInput.value.trim(),
                accountNumber: accountNumberInput.value.trim(),
                accountHolder: accountHolderInput.value.trim(),
                receipt
            })
        });

        const result = await response.json();
        if (!response.ok || !result.success) {
            throw new Error(result.message || `Request failed (${response.status})`);
        }

        const websiteName = getWebsiteName();
        formStatus.classList.add('submission-confirmation');
        formStatus.textContent = selectedAgent.is_online === false
            ? `Request #${result.requestId} was submitted successfully. The Own Shop is offline. Please wait until it is back online for review. Thank you for using ${websiteName}. Best regards, ${websiteName} Team.`
            : `Request #${result.requestId} was submitted successfully. Please wait while the assigned agent reviews it. Thank you for using ${websiteName}. Best regards, ${websiteName} Team.`;
        if (state.type === 'deposit') resetDepositCountdown();
        state.requestPage = 1;
        await loadMyRequests();
        document.getElementById('corepayForm').reset();
        updatePaymentMethodOptions(selectedAgent);
        setRequestType(state.type);
        updateInstructions();
        updateTransactionRequirement();

        if (window.history.replaceState) {
            const url = new URL(window.location.href);
            url.searchParams.set('flow', state.type);
            window.history.replaceState({}, '', url);
        }
    } catch (error) {
        console.error('Could not submit COREPAY request:', error);
        formStatus.textContent = error.message || 'Could not submit your request.';
    } finally {
        submit.disabled = false;
    }
});

const initialFlow = pageQuery.get('flow');
applyLanguage();
if (masterAgentPayoutMode) {
    configureMasterAgentPayoutMode();
    loadMasterAgentPayoutOptions();
    loadMasterAgentPayoutHistory();
} else {
    setRequestType(initialFlow);
    window.setInterval(updateDepositCountdown, 1000);
    updateDepositCountdown();
    loadAgents();
    loadMyRequests();
    updateTransactionRequirement();
    loadConfiguredPaymentTimer().catch(error => {
        console.error('Could not load COREPAY timer settings:', error);
        document.getElementById('formStatus').textContent =
            `COREPAY timer settings are unavailable; using the default 15-minute reminder. ${error.message}`;
    });
    loadSavedPayoutAccounts().catch(error => {
        console.error('Could not load saved payout accounts:', error);
        document.getElementById('formStatus').textContent =
            `Saved payout accounts are unavailable. You can enter account details manually. ${error.message}`;
    });
}
