param(
  [string]$CertDir = (Join-Path $PSScriptRoot "..\certs"),
  [string]$Subject = "CN=Acbric Workspace, O=Acbric Workspace, OU=Acbric Mod Studio, C=CN",
  [string]$FriendlyName = "Acbric Mod Studio Code Signing",
  [int]$Years = 5
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $CertDir | Out-Null
$CertDir = (Resolve-Path $CertDir).Path

$charSet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
$password = -join ($bytes | ForEach-Object { $charSet[$_ % $charSet.Length] })
$securePassword = ConvertTo-SecureString $password -AsPlainText -Force

$cert = New-SelfSignedCertificate `
  -Type CodeSigningCert `
  -Subject $Subject `
  -FriendlyName $FriendlyName `
  -KeyAlgorithm RSA `
  -KeyLength 4096 `
  -HashAlgorithm SHA256 `
  -KeyExportPolicy Exportable `
  -KeyUsage DigitalSignature `
  -NotAfter (Get-Date).AddYears($Years) `
  -CertStoreLocation "Cert:\CurrentUser\My"

$pfxPath = Join-Path $CertDir "acbric-codesign.pfx"
$cerPath = Join-Path $CertDir "acbric-codesign.cer"
$passwordPath = Join-Path $CertDir "password.txt"
$thumbprintPath = Join-Path $CertDir "thumbprint.txt"

Export-PfxCertificate -Cert $cert -FilePath $pfxPath -Password $securePassword | Out-Null
Export-Certificate -Cert $cert -FilePath $cerPath | Out-Null
Set-Content -Path $passwordPath -Value $password -NoNewline -Encoding ASCII
Set-Content -Path $thumbprintPath -Value $cert.Thumbprint -NoNewline -Encoding ASCII

[pscustomobject]@{
  Subject = $cert.Subject
  Thumbprint = $cert.Thumbprint
  NotBefore = $cert.NotBefore
  NotAfter = $cert.NotAfter
  Pfx = $pfxPath
  Cer = $cerPath
  PasswordFile = $passwordPath
} | Format-List
