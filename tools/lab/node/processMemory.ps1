# The memory of each process named (comma-separated ids), or of a process and every one under it (-Root), as JSON:
# its private working set (what Task Manager's Memory column shows), its private bytes (committed, paged out or not)
# and the GPU memory it holds, dedicated (the card's own) and shared (system memory the GPU maps), summed over the
# GPU's adapters, with its name. Read-only.
param([string]$Ids = '', [int]$Root = 0)
$ErrorActionPreference = 'Stop'
$wanted = @{}
foreach ($text in $Ids.Split(',')) { if ($text) { $wanted[[int]$text] = $true } }

# (a tree: the root, then each process whose parent is in it, until none is added; this reader and its console left
# out, which a Node run's tree holds as it weighs itself)
if ($Root) {
    $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId
    $wanted[$Root] = $true
    do {
        $added = 0
        foreach ($each in $all) {
            $id = [int]$each.ProcessId
            $under = $wanted.ContainsKey([int]$each.ParentProcessId)
            if (!$wanted.ContainsKey($id) -and $under -and $id -ne 0 -and $id -ne $PID) {
                $wanted[$id] = $true
                $added++
            }
        }
    } while ($added)
}

$rows = @{}
foreach ($id in $wanted.Keys) {
    $process = Get-Process -Id $id -ErrorAction SilentlyContinue
    if (!$process) { continue }
    $rows[$id] = [ordered]@{
        id = $id
        name = $process.ProcessName
        privateWorkingSet = 0
        privateBytes = [int64]$process.PrivateMemorySize64
        gpuDedicated = 0
        gpuShared = 0
    }
}

foreach ($perf in Get-CimInstance Win32_PerfRawData_PerfProc_Process) {
    $id = [int]$perf.IDProcess
    if ($rows.ContainsKey($id)) { $rows[$id].privateWorkingSet = [int64]$perf.WorkingSetPrivate }
}

# (an instance is named pid_<id>_luid_<adapter>_phys_<n>: one per adapter and memory segment)
foreach ($counter in 'Dedicated Usage', 'Shared Usage') {
    $field = if ($counter -eq 'Dedicated Usage') { 'gpuDedicated' } else { 'gpuShared' }
    $samples = (Get-Counter "\GPU Process Memory(*)\$counter" -ErrorAction SilentlyContinue).CounterSamples
    foreach ($sample in $samples) {
        if ($sample.InstanceName -notmatch '^pid_(\d+)_') { continue }
        $id = [int]$Matches[1]
        if ($rows.ContainsKey($id)) { $rows[$id].$field += [int64]$sample.CookedValue }
    }
}

ConvertTo-Json -Compress -InputObject @($rows.Values)
