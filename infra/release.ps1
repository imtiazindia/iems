$ErrorActionPreference='Stop'
$region='ap-south-1'
$path="$env:LOCALAPPDATA\IEMS"
New-Item -ItemType Directory -Force .local | Out-Null
if (!(Test-Path '.local/ca.pem')){Invoke-WebRequest https://truststore.pki.rds.amazonaws.com/ap-south-1/ap-south-1-bundle.pem -OutFile .local/ca.pem}
npm.cmd run build
if($LASTEXITCODE){throw 'Web build failed'}
npm.cmd run bundle
if($LASTEXITCODE){throw 'Package failed'}
$web=@{}
(aws cloudformation describe-stacks --region $region --stack-name iems-web --query 'Stacks[0].Outputs' | ConvertFrom-Json) | ForEach-Object {$web[$_.OutputKey]=$_.OutputValue}
if (!$web.Function) {throw 'Web stack is not ready'}
aws lambda update-function-code --region $region --function-name $web.Function --zip-file fileb://.local/app.zip --query 'LastUpdateStatus'
if($LASTEXITCODE){throw 'Upload failed'}
aws lambda wait function-updated-v2 --region $region --function-name $web.Function
if($LASTEXITCODE){throw 'Update failed'}
$owner=[Net.NetworkCredential]::new('',(Import-Clixml "$path\db.xml")).Password
$payload=@{initialize=$true;owner=$owner;pins=(Get-Content "$path\pilot.json" -Raw | ConvertFrom-Json)}|ConvertTo-Json -Compress
aws lambda invoke --region $region --function-name $web.Function --cli-binary-format raw-in-base64-out --payload $payload .local/result.json
if($LASTEXITCODE -or !(Get-Content .local/result.json -Raw | ConvertFrom-Json).ok){throw 'Initialisation failed'}
$web.Endpoint | Set-Content .local/endpoint
Write-Output $web.Endpoint
