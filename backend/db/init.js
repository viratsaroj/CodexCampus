const { pool } = require('./index');

const createTables = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS institutions (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        domain_regex VARCHAR(255),
        unique_code VARCHAR(100) UNIQUE
      );

      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        full_name VARCHAR(255) NOT NULL,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        mobile VARCHAR(20),
        college_name VARCHAR(255),
        course VARCHAR(100),
        branch VARCHAR(100),
        grad_year INTEGER,
        role VARCHAR(50) DEFAULT 'student',
        department_code VARCHAR(100),
        profile_photo TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS otps (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        otp VARCHAR(60) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS projects (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        core_problem TEXT,
        what_works TEXT,
        known_bugs TEXT,
        status VARCHAR(50),
        live_link TEXT,
        is_group_project BOOLEAN DEFAULT false,
        lead_author_id INTEGER REFERENCES users(id),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS project_members (
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (project_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS tech_stacks (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS saved_projects (
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        project_id INTEGER REFERENCES projects(id) ON DELETE CASCADE,
        saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, project_id)
      );

      CREATE TABLE IF NOT EXISTS college_requests (
        id SERIAL PRIMARY KEY,
        student_name VARCHAR(255) NOT NULL,
        student_email VARCHAR(255) NOT NULL,
        college_name VARCHAR(255) NOT NULL,
        domain VARCHAR(255) NOT NULL,
        message TEXT,
        status VARCHAR(20) DEFAULT 'pending',
        approval_token VARCHAR(100) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS faculty_requests (
        id SERIAL PRIMARY KEY,
        faculty_name  VARCHAR(255) NOT NULL,
        faculty_email VARCHAR(255) NOT NULL,
        college_name  VARCHAR(255) NOT NULL,
        department    VARCHAR(255) NOT NULL,
        domain        VARCHAR(255) NOT NULL,
        message       TEXT,
        status        VARCHAR(20) DEFAULT 'pending',
        issue_token   VARCHAR(100) UNIQUE NOT NULL,
        generated_code VARCHAR(100),
        created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Indexes for query performance
    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_projects_lead_author ON projects(lead_author_id);
      CREATE INDEX IF NOT EXISTS idx_tech_stacks_project ON tech_stacks(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_members_user ON project_members(user_id);
      CREATE INDEX IF NOT EXISTS idx_project_members_project ON project_members(project_id);
      CREATE INDEX IF NOT EXISTS idx_saved_projects_user ON saved_projects(user_id);
      CREATE INDEX IF NOT EXISTS idx_otps_email ON otps(email);
      CREATE INDEX IF NOT EXISTS idx_college_requests_token ON college_requests(approval_token);
      CREATE INDEX IF NOT EXISTS idx_college_requests_domain ON college_requests(domain);
      CREATE INDEX IF NOT EXISTS idx_college_requests_status ON college_requests(status);
      CREATE INDEX IF NOT EXISTS idx_faculty_requests_token ON faculty_requests(issue_token);
      CREATE INDEX IF NOT EXISTS idx_faculty_requests_email ON faculty_requests(faculty_email);
    `);

    await client.query('COMMIT');
    console.log('Database tables and indexes created successfully!');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creating tables:', err);
    process.exit(1);
  } finally {
    client.release();
    pool.end();
  }
};

createTables();
