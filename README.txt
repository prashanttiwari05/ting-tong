Butterfly Labs website (preview)

HOW TO OPEN
1. Unzip the folder.
2. Double-click index.html. It opens in your browser.
3. Use the menu to visit the other pages. They are all in this folder:
   index.html         Home
   biomarkers.html     Biomarker tests
   folinic.html        Compounded folinic acid
   order.html          Start assessment / order form
   label.html          Bottle label (internal tool)
   how-it-works.html   How it works
   conditions.html     Conditions (the Programs menu item)
   our-science.html    Our science (the Science & Results menu item)
   about.html          About, MD-21 and ISO details
   privacy-policy.html Privacy policy
   site.css, site.js   Shared styles for the five static pages

NOTES
- Keep support.js and the assets folder next to the pages. Do not rename them.
- Fonts load from Google Fonts, so you need an internet connection to see the exact fonts.
- If your browser blocks anything when opening files directly, run this in the folder
  and open http://localhost:8000 :
      python3 -m http.server 8000
- The order form and callback form do not send data anywhere yet. They only show
  the confirmation screens.
