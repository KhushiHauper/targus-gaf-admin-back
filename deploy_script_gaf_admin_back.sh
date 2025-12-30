#!/bin/bash

set -e  # Exit script if any command fails

# Git Pull
ssh -o StrictHostKeyChecking=no azureuser@20.69.99.11 'cd /home/azureuser/targus-gaf-admin-back/ && git pull'

#npm install and new build

ssh -o StrictHostKeyChecking=no azureuser@20.69.99.11 'cd /home/azureuser/targus-gaf-admin-back/ && source /home/azureuser/.nvm/nvm.sh && nvm use 18.16.1 && /home/azureuser/.nvm/versions/node/v18.16.1/bin/npm install'
ssh -o StrictHostKeyChecking=no azureuser@20.69.99.11 'cd /home/azureuser/targus-gaf-admin-back/ && source /home/azureuser/.nvm/nvm.sh && nvm use 18.16.1 && /home/azureuser/.nvm/versions/node/v18.16.1/bin/npm run build'




#pm2 service restart
ssh -o StrictHostKeyChecking=no azureuser@20.69.99.11 'cd /home/azureuser/targus-gaf-admin-back/ && source /home/azureuser/.nvm/nvm.sh && nvm use 18.16.1 && /home/azureuser/.nvm/versions/node/v18.16.1/bin/pm2 restart 0'
#ssh -o StrictHostKeyChecking=no azureuser@20.69.99.11 'cd /home/azureuser/targus-gaf-admin-back/ && source /home/azureuser/.nvm/nvm.sh && nvm use 18.16.1 && /home/azureuser/.nvm/versions/node/v18.16.1/bin/pm2 start npm --name admin-backend -- start'



echo "Script executed successfully"

