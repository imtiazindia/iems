$ErrorActionPreference='Stop'
$region='ap-south-1'
$path="$env:LOCALAPPDATA\IEMS"
function Get-IemsSecret($name){
 if (!(Test-Path "$path\$name.xml")) {
  ConvertTo-SecureString ([Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))) -AsPlainText -Force | Export-Clixml "$path\$name.xml"
 }
 return [Net.NetworkCredential]::new('',(Import-Clixml "$path\$name.xml")).Password
}
$db=@{}
(aws cloudformation describe-stacks --region $region --stack-name iems-db --query 'Stacks[0].Outputs' | ConvertFrom-Json) | ForEach-Object {$db[$_.OutputKey]=$_.OutputValue}
if (!$db.Host){throw 'Database not ready'}
aws cloudformation deploy --region $region --stack-name iems-web --template-file infra/web.yml --parameter-overrides "Host=$($db.Host)" "Client=$($db.Client)" "Subnets=$($db.Subnets)" "Password=$(Get-IemsSecret app)" "Key=$(Get-IemsSecret key)" "Invite=$(Get-IemsSecret invite)" --capabilities CAPABILITY_IAM --no-fail-on-empty-changes
if ($LASTEXITCODE) {throw 'Web deployment failed'}
