param([string]$Message = "Update")
Set-Location $PSScriptRoot
$env:EXPO_PUBLIC_GEMINI_KEY = ((Get-Content .env.local) -replace '^EXPO_PUBLIC_GEMINI_KEY=', '')
npx --yes eas-cli@latest update --channel main --platform ios --environment production --message $Message --non-interactive
if (-not (Select-String -Path dist\_expo\static\js\ios\*.hbc -Pattern 'AQ.' -SimpleMatch -Quiet)) { throw 'Gemini key missing from update' }
