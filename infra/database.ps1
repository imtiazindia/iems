$ErrorActionPreference='Stop'
$region='ap-south-1'
$path="$env:LOCALAPPDATA\IEMS"
New-Item -ItemType Directory -Force $path | Out-Null
if (!(Test-Path "$path\db.xml")) {
  ConvertTo-SecureString ([Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))) -AsPlainText -Force | Export-Clixml "$path\db.xml"
}
$password=[Net.NetworkCredential]::new('',(Import-Clixml "$path\db.xml")).Password
$vpc=aws ec2 describe-vpcs --region $region --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text
$subnets=(aws ec2 describe-subnets --region $region --filters "Name=vpc-id,Values=$vpc" Name=default-for-az,Values=true --query 'Subnets[].SubnetId' --output text) -replace '\s+',','
aws cloudformation deploy --region $region --stack-name iems-db --template-file infra/database.yml --parameter-overrides Network=$vpc Subnets=$subnets Password=$password --no-fail-on-empty-changes
if ($LASTEXITCODE) {throw 'Database deployment failed'}
