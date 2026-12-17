# Roast my notes: setup guide (Hinglish)

Is folder mein poori website hai. Iske 3 hisse hain:

- `index.html` : website ka page (slides, awaaz, captions wala player).
- `netlify/functions/lecture.mjs` : chhota sa server code jo aapke notes AI (Gemini) ko bhejta hai. AI ki key yahin chhupi rehti hai, page mein nahi.
- `netlify.toml` : Netlify ko batata hai ki kya kahan hai. Isse kuch badalna nahi hai.

Total kaam: 4 steps, lagbhag 20 minute. Sab free hai.

---

## Step 1: Gemini ki free key lein

1. https://aistudio.google.com/apikey kholein aur Google account se login karein.
2. "Create API key" dabayein.
3. Jo lambi key aaye, use copy karke kahin note kar lein. Ye password jaisi hai, kisi ko mat dikhana.

## Step 2: Files GitHub par daalein

1. https://github.com par login karein, phir "New repository" banayein. Naam kuch bhi rakh sakte hain, jaise `roast-my-notes`. "Private" chunein.
2. Repository ke andar "uploading an existing file" (ya "Add file" > "Upload files") dabayein.
3. Is folder ke andar ki sab cheezein drag karke daalein: `index.html`, `netlify.toml`, `SETUP.md` aur poora `netlify` folder (uske andar `functions` aur `lecture.mjs` ke saath).
4. "Commit changes" dabayein.

Dhyan dein: `netlify` folder ke andar `functions` folder aur uske andar `lecture.mjs` hona zaroori hai. Agar folder drag na ho to "Add file" > "Create new file" mein naam `netlify/functions/lecture.mjs` likhein (slash likhne se folder ban jaate hain) aur code paste kar dein.

## Step 3: Netlify par website chalayein

1. https://app.netlify.com par login karein (GitHub se login sabse aasaan hai).
2. "Add new project" > "Import an existing project" > GitHub chunein, aur apni repository chunein.
3. Build settings jaise hain waise hi chhod dein. "Deploy" dabayein.

## Step 4: Key Netlify mein daalein

1. Netlify mein apna project kholein > "Project configuration" > "Environment variables".
2. "Add a variable" dabayein.
   - Key: `GEMINI_API_KEY`
   - Value: Step 1 wali key
3. Save karke "Deploys" mein jaayein aur "Trigger deploy" > "Deploy project" dabayein. (Key sirf naye deploy ke baad kaam karti hai.)
4. Netlify ka dia hua link kholein, notes paste karein aur "make my lecture" dabayein.

---

## Agar kuch na chale

| Page par ye likha aaye | Matlab | Kya karein |
|---|---|---|
| "demo mode: the ai writer is not connected here" | Function chal nahi raha | Check karein ki `netlify/functions/lecture.mjs` sahi folder mein hai, phir dobara deploy karein. |
| "the ai key is missing" | Key nahi mili | Step 4 dobara karein, aur uske baad naya deploy chalayein. |
| "the ai model name ... was not found" | Model ka naam purana ho gaya | AI Studio mein dekhein ki abhi kaunse Flash model ke naam hain. Netlify mein `GEMINI_MODEL` naam ka variable banayein aur value mein wo naam daalein. Default `gemini-3.8-flash` hai. |
| "the free ai quota is used up" | Free limit poori ho gayi | 1 minute ruk kar dobara try karein. Free key par per minute aur per day limit hoti hai. |
| "the ai service refused the request" | Key galat hai | Key dobara copy karke Netlify mein daalein. |

## Zaroori baatein

- **Link private rakhein.** Website ka link jiske paas ho wo aapki free AI limit use kar sakta hai. Free key par bill nahi banta, lekin limit jaldi khatam ho sakti hai.
- **File limit:** PDF aur photos milakar lagbhag 4 MB tak. Phone ki photos page khud chhoti kar deta hai. Word (.docx) files abhi nahi padhi jaati. Unhe PDF bana lein ya text paste karein.
- **Awaaz:** abhi browser ki apni awaaz use hoti hai. Free hai lekin thodi robotic hai. Phone par Chrome mein sabse achhi chalti hai.
- **Video:** "add video to this scene" se apni video file kisi scene mein laga sakte hain. Wo sirf us session tak rehti hai.
- **Limits badal sakti hain.** Free tiers ki limits bina bataye badalti rehti hain, isliye kabhi error aaye to pehle Google AI Studio ka rate-limit page dekhein.
