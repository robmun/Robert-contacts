// Oude adressen (index.html, voorbeeld.html) sturen door naar de contactenlijst, met behoud van ?v=… en #contact
location.replace('contacten.html' + location.search + location.hash);
