# Deployment Guide

How Photogram is deployed to AWS: photos in **S3**, and the API + React app
on a single **EC2** server running Ubuntu, with **nginx** in front and **pm2**
keeping the API alive.

```
            Browser
               |
               v
   http://<server-ip>  (port 80)
               |
            [ nginx ]
           /         \
   /api/* ->          \-> everything else
   Node API            serves the built
   (pm2, :4000)        React app (static files)
        |                       |
   PostgreSQL              images load from
   (on the box)            Amazon S3
```

Replace anything in `<angle brackets>` with your own values. **Never commit real
secrets** — the `.env` file is git-ignored on purpose.

---

## Part 1 — Image storage (Amazon S3)

1. **Create a bucket** (S3 → Create bucket). Pick a globally-unique name and a
   region (e.g. `us-east-1`). Under *Block Public Access*, uncheck "Block all
   public access" and acknowledge (photos are meant to be publicly viewable).
2. **Make objects public to read** — bucket → Permissions → Bucket policy:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Sid": "PublicReadGetObject",
         "Effect": "Allow",
         "Principal": "*",
         "Action": "s3:GetObject",
         "Resource": "arn:aws:s3:::<bucket-name>/*"
       }
     ]
   }
   ```
3. **Create an upload-only IAM user** (IAM → Users → Create user) and attach a
   policy limited to your bucket:
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::<bucket-name>/*"
       }
     ]
   }
   ```
   Create an **access key** ("Application running outside AWS") and save the
   key ID + secret — they go in the server's `.env`.

> The storage logic lives in [`server/src/storage.ts`](server/src/storage.ts).
> Swapping local disk for S3 was a change to that one file.

---

## Part 2 — Launch the server (EC2)

1. EC2 → **Launch instance**.
   - **AMI:** Ubuntu Server 24.04 LTS (64-bit x86), free-tier eligible.
   - **Type:** t2.micro (free-tier eligible).
   - **Key pair:** create one (e.g. `photogram-key.pem`) and download it.
   - **Security group** — inbound rules:
     - SSH (22) from **My IP**
     - HTTP (80) from **Anywhere (0.0.0.0/0)**
2. Launch, wait for *Running* + *2/2 checks*, and copy the **Public IPv4**.

### Connect from your computer

```bash
# Windows PowerShell: lock down the key file first
icacls photogram-key.pem /inheritance:r
icacls photogram-key.pem /grant:r "$($env:USERNAME):R"

ssh -i photogram-key.pem ubuntu@<server-ip>
```

> If SSH "times out", it's almost always the security group: your home IP
> changed, so update the SSH rule's source to *My IP* again.

---

## Part 3 — Install software on the server

```bash
sudo apt update
sudo apt install -y postgresql nginx git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

---

## Part 4 — Set up the app and database

```bash
# Get the code
cd ~
git clone https://github.com/<you>/instagram-clone.git
cd instagram-clone/server
npm install

# Database: set a password and create the database
sudo -u postgres psql -c "ALTER USER postgres PASSWORD '<db-password>';"
sudo -u postgres createdb instagram_clone
```

Create `server/.env` (note **PGPORT=5432**, the default on the server):

```bash
nano .env
```
```env
PORT=4000
PGHOST=localhost
PGPORT=5432
PGUSER=postgres
PGPASSWORD=<db-password>
PGDATABASE=instagram_clone
JWT_SECRET=<long-random-string>
JWT_EXPIRES_IN=7d
AWS_REGION=us-east-1
S3_BUCKET=<bucket-name>
AWS_ACCESS_KEY_ID=<key-id>
AWS_SECRET_ACCESS_KEY=<secret>
```

> Generate a strong JWT secret with:
> `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

Create the tables:
```bash
npm run db:setup
```

---

## Part 5 — Run the API with pm2

```bash
npm run build                                  # compile TypeScript -> dist/
pm2 start dist/index.js --name photogram-api   # start it
pm2 save                                        # remember it
pm2 startup                                     # then run the sudo command it prints
curl http://localhost:4000/api/health           # -> {"status":"ok",...}
```

pm2 restarts the API automatically if it crashes or the server reboots.

---

## Part 6 — Build the frontend and serve it with nginx

```bash
# Build the React app
cd ~/instagram-clone/client
npm install
npm run build

# Copy the built files where nginx can serve them
sudo mkdir -p /var/www/photogram
sudo cp -r dist/* /var/www/photogram/
```

Create the nginx site — `sudo nano /etc/nginx/sites-available/photogram`:
```nginx
server {
    listen 80;
    server_name _;

    client_max_body_size 6M;          # allow ~5 MB image uploads

    root /var/www/photogram;          # the built React app
    index index.html;

    location /api/ {                   # API -> Node backend
        proxy_pass http://localhost:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {                       # everything else -> React (SPA routing)
        try_files $uri /index.html;
    }
}
```

Enable it and reload:
```bash
sudo ln -s /etc/nginx/sites-available/photogram /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Visit **`http://<server-ip>`** — the full app is live. The frontend works
unchanged because it calls the API with relative `/api/...` paths, which nginx
routes to the backend (same origin, so no CORS needed).

---

## Redeploying after code changes

Pull the latest code and rebuild whichever part changed:

```bash
cd ~/instagram-clone
git pull

# If the backend changed:
cd server && npm install && npm run build && pm2 restart photogram-api

# If the frontend changed:
cd ~/instagram-clone/client && npm install && npm run build
sudo cp -r dist/* /var/www/photogram/
```

---

## Notes & next steps

- **HTTP vs HTTPS:** the site runs on HTTP, so browsers show "Not secure". To
  get the padlock, point a domain at the server and run **Certbot** for a free
  Let's Encrypt certificate (also open port 443 in the security group).
- **Public IP:** an EC2 instance's public IP changes when you stop/start it.
  Attach an **Elastic IP** for a fixed address.
- **Secrets hardening:** instead of AWS keys in `.env`, attach an **IAM role**
  to the EC2 instance so the app gets S3 access with no keys on disk.
- **Cost:** one t2.micro + the storage used here fit AWS's 12-month free tier.
  Stop or terminate the instance when you're done to avoid charges later.
