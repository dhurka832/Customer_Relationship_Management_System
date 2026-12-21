#!/usr/bin/env bash

set -o errexit

cd frontend
npm install
npm run build
cd ..

pip install -r backend/requirements.txt

python backend/manage.py collectstatic --noinput

python backend/manage.py migrate