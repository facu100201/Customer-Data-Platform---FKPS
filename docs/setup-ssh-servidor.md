# Setup de SSH en el servidor CDP (solo por ZeroTier)

Instrucciones para Claude Code ejecutándose **en el servidor** del CDP FKPS. El objetivo es que los
equipos de la red ZeroTier puedan entrar a este servidor por SSH, sin abrir el puerto 22 a ninguna otra
red.

## Contexto

| Dato | Valor |
|---|---|
| Sistema | Windows 11, Apache en `C:\Apache24` |
| Subred ZeroTier real | `192.168.196.0/24` |
| IP ZeroTier esperada de este servidor | `192.168.196.73` |
| Cliente que se va a conectar | `192.168.196.125` |
| Puerto 80 | Ya responde por ZeroTier (`Server: Apache`, sin versión) |
| Puerto 22 | Cerrado desde el cliente al momento de escribir esto |

La subred real es `192.168.196.0/24`. `.env.example`, `infra/apache/cdp.conf` y
`infra/windows/firewall-zerotier.ps1` ya la usan; si ves `10.147.20.0/24` en algún `.env` del servidor,
es de una versión anterior del repo.

## Reglas

- Todos los comandos van en PowerShell **como administrador**. Comprueba primero con
  `([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')`.
  Si da `False`, detente y pide al usuario que abra una sesión elevada.
- No abras el puerto 22 a `Any`. Solo a `192.168.196.0/24`.
- No toques las reglas `CDP bloquear 3000/5432/11434` ni `CDP Apache 80 (ZeroTier)`.
- No cambies la configuración de ZeroTier ni de Apache como parte de esta tarea.
- No escribas contraseñas en archivos ni en la salida.

## Pasos

### 1. Instalar OpenSSH Server

No uses `Get-WindowsCapability -Name 'OpenSSH.Server*'`: en este equipo devolvió vacío y el
`Add-WindowsCapability` siguiente falló con "el argumento es null". Filtra con `Where-Object`:

```powershell
$cap = Get-WindowsCapability -Online | Where-Object Name -like 'OpenSSH.Server*'
$cap | Format-Table Name, State
if ($cap -and $cap.State -ne 'Installed') { Add-WindowsCapability -Online -Name $cap.Name }
```

Si `$cap` sigue vacío o la instalación falla (sin internet o Windows Update bloqueado), detente y pide
al usuario instalarlo a mano en **Configuración → Sistema → Características opcionales → Ver
características → Servidor OpenSSH**.

### 2. Arrancar el servicio

```powershell
Start-Service sshd
Set-Service sshd -StartupType Automatic
```

### 3. Firewall: 22 solo para ZeroTier

La instalación crea `OpenSSH-Server-In-TCP`, abierta a cualquier origen. Se desactiva y se reemplaza:

```powershell
Get-NetFirewallRule -Name 'OpenSSH-Server-In-TCP' -ErrorAction SilentlyContinue | Disable-NetFirewallRule
Get-NetFirewallRule -DisplayName 'CDP SSH 22 (ZeroTier)' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName 'CDP SSH 22 (ZeroTier)' -Direction Inbound -Action Allow `
  -Protocol TCP -LocalPort 22 -RemoteAddress 192.168.196.0/24 -Profile Any | Out-Null
```

### 4. Shell por defecto: PowerShell

```powershell
New-ItemProperty -Path 'HKLM:\SOFTWARE\OpenSSH' -Name DefaultShell `
  -Value 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' -PropertyType String -Force | Out-Null
Restart-Service sshd
```

### 5. Verificar

```powershell
Get-Service sshd | Format-Table Name, Status, StartType
Get-NetTCPConnection -LocalPort 22 -State Listen | Format-Table LocalAddress, LocalPort
Get-NetIPAddress -AddressFamily IPv4 | Where-Object InterfaceAlias -like 'ZeroTier*' | Format-Table InterfaceAlias, IPAddress
Get-NetFirewallRule | Where-Object { $_.DisplayName -like 'CDP*' -or $_.Name -like 'OpenSSH*' } | ForEach-Object {
  [pscustomobject]@{
    Regla   = $_.DisplayName
    Activa  = $_.Enabled
    Accion  = $_.Action
    Puerto  = ($_ | Get-NetFirewallPortFilter).LocalPort
    Origen  = ($_ | Get-NetFirewallAddressFilter).RemoteAddress
  }
} | Format-Table -AutoSize
Write-Host "Usuario para SSH: $env:USERNAME"
```

Resultado correcto:

- `sshd` en `Running` y `Automatic`.
- Algo escuchando en el puerto `22`.
- Una interfaz ZeroTier con `192.168.196.73`. Si la IP es otra, avísalo: el cliente está probando
  contra `.73`.
- `CDP SSH 22 (ZeroTier)` activa, `Allow`, puerto 22, origen `192.168.196.0/24`.
- `OpenSSH SSH Server (sshd)` con `Activa = False`.

## Al terminar

Entrega al usuario:

1. La salida del paso 5.
2. El usuario con el que se entra (`$env:USERNAME`). Si la cuenta de Windows es una cuenta Microsoft,
   avisa que puede requerir el correo completo como usuario y la contraseña de la cuenta, no el PIN.
3. El comando para probar desde el cliente: `ssh <usuario>@192.168.196.73`.

## Pendientes que no son parte de esta tarea

Repórtalos al usuario, pero no los cambies sin que lo pida:

- Apache en este servidor está sirviendo `C:\Apache24\htdocs\index.html`, una página de práctica
  ("Iniciar Sesión — Tu Cuenta") que **no es el CDP**: acepta cualquier correo y contraseña y decide el
  "rol" por el texto del correo. El CDP no está desplegado (`/api/health` responde 404). Se despliega con
  `infra/windows/deploy.ps1`.
- `ZT_SUBNET` en los `.env` del servidor (`C:\cdp\config\*.env`) debe ser `192.168.196.0/24`.
