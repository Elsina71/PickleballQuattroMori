@echo off
rem Pubblica online l%27app Pickleball Quattro Mori (sito e regole del database).
cd /d "%~dp0"
echo.
echo Pubblicazione di Pickleball Quattro Mori in corso...
echo.
call firebase deploy --only hosting,firestore:rules --project pickleball-quattromori
echo.
echo Se sopra vedi "Deploy complete!" la pubblicazione e%27 riuscita.
echo Altrimenti copia il messaggio e invialo a Claude.
echo.
pause
