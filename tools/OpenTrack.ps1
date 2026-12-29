# Opt-in loopback adapter, only for local OpenTrack orientation data.
$ErrorActionPreference = 'Stop'
$loopback = [Net.IPAddress]::Loopback
$udp = [Net.Sockets.UdpClient]::new([Net.IPEndPoint]::new($loopback,4242))
$hub = [Net.Sockets.TcpListener]::new($loopback,4243)
$clients = [Collections.ArrayList]::new()
$remote = [Net.IPEndPoint]::new($loopback,0)
$ascii = [Text.Encoding]::ASCII
$separator = [Environment]::NewLine
$culture = [Globalization.CultureInfo]::InvariantCulture
$timer = [Diagnostics.Stopwatch]::StartNew()
$last = -1000
try {
 $hub.Start()
 Write-Host 'Send UDP over network to 127.0.0.1 port 4242 in OpenTrack.'
 Write-Host 'Enable OpenTrack rotation in the flight settings. Close this window to stop.'
 while ($true) {
  if ($hub.Pending()) {
   $client = $hub.AcceptTcpClient()
   try {
    $client.NoDelay = $true
    $client.ReceiveTimeout = 350
    $client.SendTimeout = 200
    $connection = $client.GetStream()
    $reader = [IO.StreamReader]::new($connection, $ascii)
    $verb = $reader.ReadLine()
    $origin = ''
    $hostName = ''
    for ($i=0; $i -lt 64; $i++) {
     $line = $reader.ReadLine()
     if (!$line) { break }
     if ($line -match '^Origin: (.+)$') { $origin = $Matches[1] }
     if ($line -match '^Host: (.+)$') { $hostName = $Matches[1] }
    }
    if ($hostName -ne '127.0.0.1:4243' -or $verb -notmatch '^(GET|OPTIONS) /pose HTTP/1\.[01]$' -or $origin -notmatch '^(null|http://(localhost|127\.0\.0\.1)(:\d+)?)$') {
     $client.Dispose()
     continue
    }
    $headers = @('HTTP/1.1 200 OK','Content-Type: text/event-stream','Cache-Control: no-store',"Access-Control-Allow-Origin: $origin",'Access-Control-Allow-Methods: GET, OPTIONS','Access-Control-Allow-Private-Network: true')
    if ($verb.StartsWith('OPTIONS')) { $headers += 'Content-Length: 0' }
    $output = $ascii.GetBytes(($headers -join $separator) + $separator + $separator)
    $connection.Write($output,0,$output.Length)
    if ($verb.StartsWith('OPTIONS')) { $client.Dispose() }
    else { [void]$clients.Add($client) }
   } catch { $client.Dispose() }
  }
  $packet = $null
  while ($udp.Available -gt 0) { $packet = $udp.Receive([ref]$remote) }
  if ($packet.Length -eq 48 -and $timer.ElapsedMilliseconds - $last -ge 9) {
   $last = $timer.ElapsedMilliseconds
   $values = foreach ($offset in 24,32,40) { [BitConverter]::ToDouble($packet,$offset).ToString("0.0000",$culture) }
   $output = $ascii.GetBytes("data: " + ($values -join ',') + $separator + $separator)
   foreach ($client in $clients.ToArray()) {
    try { $client.GetStream().Write($output,0,$output.Length) }
    catch { $client.Dispose(); $clients.Remove($client) }
   }
  }
  [Threading.Thread]::Sleep(3)
 }
} finally {
 foreach ($client in $clients) { $client.Dispose() }
 $udp.Dispose()
 $hub.Stop()
}
