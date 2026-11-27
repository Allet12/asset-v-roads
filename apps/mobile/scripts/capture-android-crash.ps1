param(
  [string]$AdbPath,
  [ValidatePattern('^[A-Za-z0-9_.:-]+$')][string]$Serial
)
$ErrorActionPreference='Stop'
$mobileRoot=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$diagnosticsDirectory=Join-Path $mobileRoot '.validation\android-crash'
New-Item -ItemType Directory -Path $diagnosticsDirectory -Force | Out-Null
if(!$AdbPath){
  $existing=Get-Command adb.exe -ErrorAction SilentlyContinue
  if($existing){$AdbPath=$existing.Source}
  elseif(Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe')){$AdbPath=Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'}
  else{
    $AdbPath=Join-Path $diagnosticsDirectory 'tools\platform-tools\adb.exe'
    if(!(Test-Path -LiteralPath $AdbPath)){
      Write-Host 'Downloading official Google Android Platform Tools (no Android Studio required)...'
      $archivePath=Join-Path $diagnosticsDirectory 'platform-tools.zip'
      [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
      Invoke-WebRequest -UseBasicParsing -Uri 'https://dl.google.com/android/repository/platform-tools-latest-windows.zip' -OutFile $archivePath
      Expand-Archive -LiteralPath $archivePath -DestinationPath (Join-Path $diagnosticsDirectory 'tools') -Force
    }
  }
}
if(!(Test-Path -LiteralPath $AdbPath)){throw 'adb.exe was not found. Download Android SDK Platform Tools from https://developer.android.com/tools/releases/platform-tools and pass -AdbPath with its full path.'}
$AdbPath=(Resolve-Path -LiteralPath $AdbPath).Path
function Invoke-Adb {
  param([string[]]$Arguments)
  $start=New-Object Diagnostics.ProcessStartInfo
  $start.FileName=$AdbPath
  $start.Arguments=($Arguments | ForEach-Object {'"'+$_+'"'}) -join ' '
  $start.UseShellExecute=$false
  $start.CreateNoWindow=$true
  $start.RedirectStandardOutput=$true
  $start.RedirectStandardError=$true
  $process=New-Object Diagnostics.Process
  $process.StartInfo=$start
  try{
    [void]$process.Start()
    $outTask=$process.StandardOutput.ReadToEndAsync()
    $errorTask=$process.StandardError.ReadToEndAsync()
    if(!$process.WaitForExit(30000)){$process.Kill();throw 'ADB timed out. Reconnect the unlocked phone and retry.'}
    $output=$outTask.GetAwaiter().GetResult()
    $errorText=$errorTask.GetAwaiter().GetResult()
    if($process.ExitCode -ne 0){throw ('ADB failed: '+$errorText.Trim())}
    return $output
  }finally{$process.Dispose()}
}
[void](Invoke-Adb -Arguments @('start-server'))
$devices=Invoke-Adb -Arguments @('devices','-l')
$ready=@($devices -split '\r?\n' | Where-Object {$_ -match '^\S+\s+device(?:\s|$)'})
if(!$ready.Count){Write-Host $devices;throw 'No authorised Android device. Connect by a data-capable USB cable, enable USB debugging and accept the Allow USB debugging prompt on the unlocked phone, then rerun.'}
if(!$Serial){if($ready.Count -ne 1){throw 'Multiple devices found. Rerun with -Serial using the target ID shown by adb devices.'};$Serial=($ready[0] -split '\s+')[0]}
if(!($ready | Where-Object {($_ -split '\s+')[0] -eq $Serial})){throw 'The selected device is not authorised or connected.'}
$package='com.assetvroads.app'
$installed=Invoke-Adb -Arguments @('-s',$Serial,'shell','pm','path',$package)
if($installed -notmatch 'package:'){throw 'Asset V Roads is not installed on this device. Install the completed Android preview APK first.'}
Write-Host 'Opening the installed app. This does not uninstall it or clear its data.'
[void](Invoke-Adb -Arguments @('-s',$Serial,'shell','am','force-stop',$package))
$deviceTime=(Invoke-Adb -Arguments @('-s',$Serial,'shell','date','+%m-%d_%H:%M:%S.000')).Trim().Replace('_',' ')
$launch=Invoke-Adb -Arguments @('-s',$Serial,'shell','monkey','-p',$package,'-c','android.intent.category.LAUNCHER','1')
Start-Sleep -Seconds 12
$logArguments=@('-s',$Serial,'logcat','-d','-b','main','-b','system','-b','crash','-v','threadtime')
if($deviceTime -match '^\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.000$'){$logArguments+=@('-T',$deviceTime)}
$logArguments+=@('AndroidRuntime:E','ReactNativeJS:V','ReactNative:E','Expo:E','ExpoModulesCore:E','DEBUG:F','libc:F','ActivityManager:I','ActivityTaskManager:I','*:S')
$logs=Invoke-Adb -Arguments $logArguments
# Filter launch-manager messages for other packages; retain crash stack continuations.
$lines=@($logs -split '\r?\n' | Where-Object {$_ -notmatch '\s(?:ActivityManager|ActivityTaskManager)\s*:' -or $_ -match [regex]::Escape($package)})
$sanitised=($lines -join [Environment]::NewLine) -replace 'Bearer\s+[A-Za-z0-9_.-]+','Bearer [REDACTED]' -replace 'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+','[REDACTED JWT]'
$logPath=Join-Path $diagnosticsDirectory ('assetvroads-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'.log')
[IO.File]::WriteAllText($logPath,$sanitised)
Write-Host ('Crash log saved: '+$logPath)
Write-Host 'Review this diagnostic log before sharing. It is ignored by Git.'
Write-Host (($sanitised -split '\r?\n' | Select-Object -Last 100) -join [Environment]::NewLine)
