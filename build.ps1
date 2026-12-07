# Compile Neon Arsenal + l'installateur, puis crée dist\NeonDrive.zip
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null

# compilateur : Roslyn de Visual Studio si dispo (sinon celui de .NET Framework)
$csc = $null
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
if (Test-Path $vswhere) {
    $vs = & $vswhere -latest -products * -property installationPath
    if ($vs) { $c = Join-Path $vs "MSBuild\Current\Bin\Roslyn\csc.exe"; if (Test-Path $c) { $csc = $c } }
}
if (-not $csc) { $csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" }
Write-Host "Compilateur : $csc"

$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$refs = "WPF\PresentationFramework.dll", "WPF\PresentationCore.dll", "WPF\WindowsBase.dll", "System.Xaml.dll", "System.dll", "System.Core.dll", "mscorlib.dll" |
    ForEach-Object { "/r:$fw\$_" }
$manifest = Join-Path $root "app.manifest"       # identité + manifeste : un .exe anonyme est pris pour un virus
$common = @("/nologo", "/nostdlib", "/noconfig", "/target:winexe", "/optimize+", "/win32manifest:$manifest") + $refs

& $csc @common /platform:x64 "/out:$dist\NeonArsenal.exe" "$root\arsenal\NeonArsenal.cs" "$root\arsenal\AssemblyInfo.cs"
if ($LASTEXITCODE) { throw "Echec de la compilation de NeonArsenal" }

$res = @("/resource:$dist\NeonArsenal.exe,NeonArsenal.exe")
foreach ($f in "index.html", "LivelyInfo.json", "LivelyProperties.json", "thumbnail.jpg") {
    $res += "/resource:$root\wallpaper\$f,wall.$f"
    $res += "/resource:$root\saisons\$f,saisons.$f"
    $res += "/resource:$root\fixe\$f,fixe.$f"
}
foreach ($f in Get-ChildItem "$root\wallpaper\game-*.js") { $res += "/resource:$($f.FullName),wall.$($f.Name)" }   # le jeu 3D
$res += "/resource:$root\wallpaper\mqtt.min.js,wall.mqtt.min.js"   # librairie réseau (multijoueur)
$res += "/resource:$root\commun\ecrans.js,commun.ecrans.js"         # mode "ecrans choisis" (copie dans les 2 fonds)
& $csc @common /platform:anycpu "/out:$dist\NeonDrive-Setup.exe" $res "$root\setup\NeonDriveSetup.cs" "$root\setup\AssemblyInfo.cs"
if ($LASTEXITCODE) { throw "Echec de la compilation de l'installateur" }

$zip = Join-Path $dist "NeonDrive.zip"
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path "$dist\NeonDrive-Setup.exe", "$root\setup\LISEZMOI.txt" -DestinationPath $zip -CompressionLevel Optimal
Write-Host ("OK : {0} ({1:N0} Ko)" -f $zip, ((Get-Item $zip).Length / 1KB))
