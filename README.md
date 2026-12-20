# CivicTrack 🏙️

### Report an issue. Track its progress. Make your neighbourhood better.

CivicTrack is a platform I built to make reporting local civic problems easier and more transparent.

We've all come across problems like potholes, overflowing garbage, broken streetlights, water leakage, or blocked drains. Reporting these issues is one thing, but knowing whether anyone is actually working on them is another.

That's where CivicTrack comes in.

It allows citizens to report problems with a description, photo, and exact location. They can also explore reports from their community, upvote issues that need attention, and follow their progress until they're resolved. Authorities get a dedicated dashboard to review complaints and share updates.

**Live Demo:** [CivicTrack](https://civictrack-swart.vercel.app/)

**GitHub:** [UTT-THE-CODER/CivicTrack](https://github.com/UTT-THE-CODER/CivicTrack)

Built solo for **Hackfinity27**.

---

## ✨ What can you do with CivicTrack?

### 👤 For Citizens

- Create an account and securely log in.
- Report civic problems with a title, category, description, photo, and map location.
- Explore community reports through a list or interactive map.
- Search and filter issues by category and status.
- Upvote issues that matter to the community.
- Keep track of personal reports and view their status history and remarks.

### 🏛️ For Authorities

- Access a dedicated dashboard for managing complaints.
- Review reports and filter them by category or status.
- Update issue progress and leave remarks.
- Monitor complaints across different stages, from submission to resolution.

### ⚙️ For Administrators

- Manage users and their access levels.
- Promote citizens to authorities or revoke their authority access.
- Manage reported issues.
- Move reports to Deleted Issues and restore them whenever needed.

### 🌐 Other Features

- Light and dark themes.
- Responsive layout for different screen sizes.
- Interactive maps powered by Leaflet.
- Community-driven issue visibility and upvoting.

---

## 🔄 How issue tracking works

Every reported issue moves through a simple workflow:

`Submitted` → `Under Review` → `In Progress` → `Resolved`

Instead of just showing the current status, CivicTrack keeps a history of status changes, including the previous status, updated status, remarks, responsible user, and timestamp.

This helps citizens understand what's happening with their reports.

---

## 🛠️ Built With

| Area | Technology |
|---|---|
| Frontend | React, Vite, Tailwind CSS |
| Routing | React Router |
| API Requests | Axios |
| UI Icons | Lucide React |
| Maps | Leaflet, React Leaflet, OpenStreetMap |
| Backend | Node.js, Express.js |
| Database | MySQL, mysql2 |
| Authentication | JWT, bcryptjs |
| Image Uploads | Multer, Cloudinary |
| Deployment | Vercel |

---

## 📁 Project Structure

```text
CivicTrack/
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── pages/
│       ├── services/
│       └── assets/
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── routes/
│   └── scripts/
│
├── vercel.json
└── README.md
```

---

## 🚀 Running the Project Locally

Want to explore or run CivicTrack on your machine? Here's how to get started.

### Prerequisites

Make sure you have:

- Node.js 20 or later
- npm
- MySQL database
- A Cloudinary account for image uploads

### 1. Clone the repository

```bash
git clone https://github.com/UTT-THE-CODER/CivicTrack.git

cd CivicTrack
```

### 2. Set up the backend

```bash
cd server
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Add your database, authentication, and Cloudinary configuration to `server/.env`:

```env
PORT=5000

DB_HOST=your_database_host
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=your_database_name
DB_SSL=true

JWT_SECRET=your_secure_jwt_secret

CLIENT_URL=http://localhost:5173

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

ADMIN_NAME=Administrator
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_admin_password
```

Use the appropriate SSL setting for your database provider. If your setup requires `DB_ADMIN_USER` and `DB_ADMIN_PASSWORD` for database initialization, configure those as well.

Generate a secure JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Initialize the database and create the first admin account:

```bash
npm run db:init
npm run seed:admin
```

Start the backend:

```bash
npm run dev
```

The API normally runs at:

`http://localhost:5000`

### 3. Set up the frontend

Open another terminal:

```bash
cd client
npm install
```

Create your frontend environment file:

```bash
cp .env.example .env
```

Configure the API URL using the variable expected by the project's API service.

Start the frontend:

```bash
npm run dev
```

Open the local URL shown by Vite, usually:

`http://localhost:5173`

You can now register as a citizen or log in using your configured admin credentials.

---

## 🔐 Security

Security was an important part of building CivicTrack.

- User passwords are hashed using bcryptjs.
- JWT authentication protects private routes.
- Backend middleware checks user roles before allowing restricted actions.
- Public registration only creates citizen accounts.
- Only administrators can promote or revoke authority access.
- Login attempts are rate limited.
- Image uploads are restricted to supported formats (JPG, PNG, and WebP) and a maximum size of 5 MB.
- Sensitive credentials are stored in environment variables rather than committed to GitHub.

---

## ☁️ Image Handling

CivicTrack uses Cloudinary to store uploaded issue photographs.

Images are validated before upload, and uploaded files are handled carefully if a database operation fails. This avoids relying on temporary server storage for files that need to remain available after deployment.

---

## 🗄️ Database & Issue Management

The application uses a MySQL-compatible database to manage users, issues, votes, and status history.

It also supports soft deletion for issue records. Deleted reports can be restored by administrators instead of being permanently removed.

---

## 🔮 What's Next?

There are still plenty of ways CivicTrack could grow. Some ideas I'd like to explore include:

- Notifications when an issue receives a status update.
- Detecting duplicate reports from nearby locations.
- Better prioritization of issues using community votes.
- More detailed analytics for authorities.
- Automated testing for important application workflows.

---

## 👨‍💻 About the Project

CivicTrack was built as a solo full-stack development project for **Hackfinity27**.

Working on it gave me the opportunity to bring together frontend development, backend APIs, database management, authentication, cloud image storage, maps, and deployment in one complete application.

**Developer:** [UTT-THE-CODER](https://github.com/UTT-THE-CODER)

---

*Built to make reporting local problems easier, and tracking their progress a little more transparent.*
