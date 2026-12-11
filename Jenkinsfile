pipeline {
    agent any

    parameters {
        choice(
            name: 'DEPLOY_TARGET',
            choices: ['private', 'public', 'hybrid'],
            description: 'Choose deployment cloud target'
        )
        choice(
            name: 'HYPERVISOR',
            choices: ['docker-local', 'virtualbox', 'hyper-v', 'aws-ec2', 'multi-hypervisor'],
            description: 'Choose target hypervisor or multi-hypervisor deployment'
        )
        string(
            name: 'ALLOWED_PORTS',
            defaultValue: '22,80,8080',
            description: 'Editable comma-separated firewall ports to allow'
        )
    }

    environment {
        IMAGE_NAME = 'hybrid-cloud-react-app'
        IMAGE_TAG  = "${env.BUILD_NUMBER ?: 'latest'}"
    }

    stages {
        stage('Validate Config') {
            steps {
                echo "Target Cloud   : ${params.DEPLOY_TARGET}"
                echo "Hypervisor     : ${params.HYPERVISOR}"
                echo "Firewall Ports : ${params.ALLOWED_PORTS}"
            }
        }

        stage('Build Docker Image') {
            steps {
                echo "Ready to build Docker image: ${IMAGE_NAME}:${IMAGE_TAG}"
                // Will be enabled once Docker is connected to Jenkins:
                // bat "docker build -t ${IMAGE_NAME}:${IMAGE_TAG} -t ${IMAGE_NAME}:latest ."
            }
        }

        stage('Apply Firewall Rules') {
            steps {
                echo "Reading baseline rules from firewall/rules.conf and applying ports: ${params.ALLOWED_PORTS}"
                // Next step: apply UFW rules on private VM and AWS Security Group rules on EC2
            }
        }

        stage('Deploy') {
            steps {
                script {
                    if (params.DEPLOY_TARGET == 'private' || params.DEPLOY_TARGET == 'hybrid') {
                        echo "[PRIVATE CLOUD] Deploying via hypervisor: ${params.HYPERVISOR}"
                    }
                    if (params.DEPLOY_TARGET == 'public' || params.DEPLOY_TARGET == 'hybrid') {
                        echo "[PUBLIC CLOUD] Deploying to AWS EC2 (hypervisor: ${params.HYPERVISOR}) and verifying with AWS Lambda"
                    }
                }
            }
        }
    }
}
