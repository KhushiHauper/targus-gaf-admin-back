pipeline {
    agent any

    tools {
        nodejs 'Node20' 
    }

    stages {
        stage('Copying required files') {
            steps {
                script {
                    sshagent(['GAF_backend_server']){
                        sh "ssh -o StrictHostKeyChecking=no ubuntu@54.183.204.103 'rm -rf /home/ubuntu/final_zips/gaf_backend'"
                        sh "scp -rq /var/jenkins_home/workspace/gaf_backend ubuntu@54.183.204.103:/home/ubuntu/final_zips"

                    }

                    
            }
        }
        }

        // testinh hook 2

     

        stage("deploy to ec2"){
            steps{
                script{
                    
                    sshagent(['GAF_backend_server']) {

                        
                        sh "ssh -o StrictHostKeyChecking=no ubuntu@54.183.204.103 ' cp /home/ubuntu/env_var/.env /home/ubuntu/final_zips/gaf_backend'"
                        
                        sh "ssh -o StrictHostKeyChecking=no ubuntu@54.183.204.103 'cd /home/ubuntu/final_zips/gaf_backend && npm install && npm run build'"
                        sh "ssh -o StrictHostKeyChecking=no ubuntu@54.183.204.103 'cd /home/ubuntu/final_zips/gaf_backend && pm2 delete 0 && pm2 start npm --name backend -- start'"


                    }
                }
            }            
        }
    }
}