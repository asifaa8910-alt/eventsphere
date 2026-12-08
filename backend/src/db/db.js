import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import postgres from './postgres.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '../../data');
const DB_FILE = path.join(DATA_DIR, 'database.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

class Database {
  constructor() {
    this.data = this.loadDatabase();
  }

  loadDatabase() {
    if (fs.existsSync(DB_FILE)) {
      try {
        const content = fs.readFileSync(DB_FILE, 'utf-8');
        return JSON.parse(content);
      } catch (err) {
        console.error('Error reading database file, re-initializing seed data:', err);
      }
    }
    const seed = this.generateSeedData();
    this.saveDatabase(seed);
    return seed;
  }

  saveDatabase(data = null) {
    if (data) this.data = data;
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Failed to save database file:', err);
    }
  }

  // Pre-seeded Lovely Professional University (LPU) data
  generateSeedData() {
    const adminPassHash = bcrypt.hashSync('Admin@123', 10);
    const volPassHash = bcrypt.hashSync('Volunteer@123', 10);
    const jan1 = '2026-01-01T00:00:00.000Z';
    const now = new Date().toISOString();

    const departments = [
      {
        id: 'dept-dso',
        name: 'Division of Student Organization (DSO)',
        code: 'DSO',
        description: 'The premier student governance & organizational division at LPU overseeing all 100+ university clubs, mega-fests, student welfare initiatives, and workforce mobilization.',
        contact_email: 'dso@lpu.in',
        category: 'Apex University Division',
        logo_url: 'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=400&q=80',
        lead_name: 'Dr. Sorabh Lakhanpal (Dean, Student Welfare & DSO)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      },
      {
        id: 'dept-dsw',
        name: 'Department of Student Welfare (DSW)',
        code: 'DSW',
        description: 'LPU DSW - Mega cultural showcases, student welfare, youth fests, leadership development and campus discipline.',
        contact_email: 'dsw@lpu.in',
        category: 'University Department',
        logo_url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&q=80',
        lead_name: 'Prof. Harpreet Singh (Director DSW)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      },
      {
        id: 'dept-coding-blocks',
        name: 'Coding Blocks LPU (Coding Club)',
        code: 'CODING_BLOCKS',
        description: 'Premier developer and competitive programming community at LPU hosting 36-hour hackathons, algorithmic bootcamps, and open-source sprints.',
        contact_email: 'codingblocks@lpu.in',
        category: 'Technical & Innovation Club',
        logo_url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=400&q=80',
        lead_name: 'Aayush Goel (Student President)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      },
      {
        id: 'dept-scse',
        name: 'School of Computer Science & Engineering (SCSE)',
        code: 'SCSE',
        description: 'LPU SCSE Department - Computer science, AI symposia, and software engineering technical conferences.',
        contact_email: 'scse.events@lpu.in',
        category: 'Academic School',
        logo_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=400&q=80',
        lead_name: 'Prof. Harpreet Kaur (SCSE Head)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      },
      {
        id: 'dept-robotics',
        name: 'LPU Robotics & Automation Club',
        code: 'ROBOTICS_CLUB',
        description: 'Student-led autonomous robotics design, combat-bot battles, drone racing, and IoT innovation championships.',
        contact_email: 'robotics@lpu.in',
        category: 'Technical & Engineering Club',
        logo_url: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=400&q=80',
        lead_name: 'Tarun Sethi (Lead Mentor)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      },
      {
        id: 'dept-cultural',
        name: 'Cultural Affairs & Performing Arts Society',
        code: 'CULTURAL_CLUB',
        description: 'Bhangra, classical music, drama, fine arts, and literary events representing LPU at national AIU youth festivals.',
        contact_email: 'cultural@lpu.in',
        category: 'Cultural & Arts Society',
        logo_url: 'https://images.unsplash.com/photo-1460723237483-7a6dc9d0b212?w=400&q=80',
        lead_name: 'Ritu Vashisth (Cultural Officer)',
        is_active: true,
        created_at: new Date('2026-01-01').toISOString()
      }
    ];

    const users = [
      {
        id: 'usr-superadmin',
        email: 'admin@lpu.in',
        password_hash: adminPassHash,
        full_name: 'Dr. Ramesh Sharma (Super Admin)',
        phone: '+91 9876543210',
        role: 'SUPER_ADMIN',
        department_id: null,
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-deptadmin',
        email: 'scse.head@lpu.in',
        password_hash: adminPassHash,
        full_name: 'Prof. Harpreet Kaur (SCSE Admin)',
        phone: '+91 9876543211',
        role: 'DEPT_ADMIN',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-coordinator',
        email: 'coordinator.techfest@lpu.in',
        password_hash: adminPassHash,
        full_name: 'Vikramaditya Rao (Event Coordinator)',
        phone: '+91 9876543212',
        role: 'EVENT_COORDINATOR',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-vol-1',
        email: 'rahul.12109845@lpu.in',
        password_hash: volPassHash,
        full_name: 'Rahul Sharma',
        phone: '+91 9812345671',
        role: 'VOLUNTEER',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-vol-2',
        email: 'priya.12108721@lpu.in',
        password_hash: volPassHash,
        full_name: 'Priya Verma',
        phone: '+91 9812345672',
        role: 'VOLUNTEER',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-vol-3',
        email: 'aman.12107632@lpu.in',
        password_hash: volPassHash,
        full_name: 'Aman Deep',
        phone: '+91 9812345673',
        role: 'VOLUNTEER',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      },
      {
        id: 'usr-vol-4',
        email: 'sneha.12105419@lpu.in',
        password_hash: volPassHash,
        full_name: 'Sneha Patel',
        phone: '+91 9812345674',
        role: 'VOLUNTEER',
        department_id: 'dept-scse',
        created_at: new Date().toISOString()
      }
    ];

    const volunteer_profiles = [
      {
        id: 'vp-1',
        user_id: 'usr-vol-1',
        reg_no: '12109845',
        department_id: 'dept-scse',
        year_of_study: 3,
        cgpa: 8.85,
        bio: 'Experienced student coordinator with strong logistics, AV tech, and registration desk experience.',
        total_verified_hours: 24.0,
        average_rating: 4.8,
        total_events_completed: 4
      },
      {
        id: 'vp-2',
        user_id: 'usr-vol-2',
        reg_no: '12108721',
        department_id: 'dept-scse',
        year_of_study: 2,
        cgpa: 9.10,
        bio: 'Enthusiastic sophomore skilled in VIP hospitality, desk management, and bilingual communication.',
        total_verified_hours: 4.0, // Low past hours -> gets positive fairness boost!
        average_rating: 4.9,
        total_events_completed: 1
      },
      {
        id: 'vp-3',
        user_id: 'usr-vol-3',
        reg_no: '12107632',
        department_id: 'dept-scse',
        year_of_study: 3,
        cgpa: 8.20,
        bio: 'Sound engineer hobbyist, stage setup technician, and crowd management volunteer.',
        total_verified_hours: 12.0,
        average_rating: 4.6,
        total_events_completed: 2
      },
      {
        id: 'vp-4',
        user_id: 'usr-vol-4',
        reg_no: '12105419',
        department_id: 'dept-scse',
        year_of_study: 4,
        cgpa: 8.95,
        bio: 'Senior volunteer, certified in First Aid & Safety, skilled in emergency coordination.',
        total_verified_hours: 16.0,
        average_rating: 4.7,
        total_events_completed: 3
      }
    ];

    const skills = [
      { id: 'sk-reg', name: 'Registration & Desk Coordination', category: 'Logistics', description: 'Attendee check-in and kit distribution' },
      { id: 'sk-sound', name: 'Stage Sound & Lighting Tech', category: 'Technical', description: 'Console operation, mic checks and stage cabling' },
      { id: 'sk-vip', name: 'VIP Guest Hospitality', category: 'PR', description: 'Guest protocol, green room coordination and escort' },
      { id: 'sk-crowd', name: 'Crowd & Queue Management', category: 'Operations', description: 'Auditorium entry/exit gate flow control' },
      { id: 'sk-firstaid', name: 'First Aid & Emergency Response', category: 'Safety', description: 'Certified basic life support and triage' }
    ];

    const volunteer_skills = [
      { id: 'vs-1', volunteer_profile_id: 'vp-1', skill_id: 'sk-reg', proficiency_level: 5, is_verified: true },
      { id: 'vs-2', volunteer_profile_id: 'vp-1', skill_id: 'sk-crowd', proficiency_level: 4, is_verified: true },
      { id: 'vs-3', volunteer_profile_id: 'vp-2', skill_id: 'sk-reg', proficiency_level: 4, is_verified: true },
      { id: 'vs-4', volunteer_profile_id: 'vp-2', skill_id: 'sk-vip', proficiency_level: 5, is_verified: true },
      { id: 'vs-5', volunteer_profile_id: 'vp-3', skill_id: 'sk-sound', proficiency_level: 5, is_verified: true },
      { id: 'vs-6', volunteer_profile_id: 'vp-3', skill_id: 'sk-crowd', proficiency_level: 3, is_verified: false },
      { id: 'vs-7', volunteer_profile_id: 'vp-4', skill_id: 'sk-firstaid', proficiency_level: 5, is_verified: true },
      { id: 'vs-8', volunteer_profile_id: 'vp-4', skill_id: 'sk-vip', proficiency_level: 4, is_verified: true }
    ];

    const volunteer_availability = [
      { id: 'va-1', volunteer_profile_id: 'vp-1', day_of_week: 1, start_time: '08:00', end_time: '18:00', status: 'AVAILABLE' },
      { id: 'va-2', volunteer_profile_id: 'vp-2', day_of_week: 1, start_time: '08:00', end_time: '18:00', status: 'AVAILABLE' },
      { id: 'va-3', volunteer_profile_id: 'vp-3', day_of_week: 1, start_time: '08:00', end_time: '18:00', status: 'AVAILABLE' },
      { id: 'va-4', volunteer_profile_id: 'vp-4', day_of_week: 1, start_time: '08:00', end_time: '18:00', status: 'AVAILABLE' }
    ];

    const events = [
      {
        id: 'evt-sartaaj-live',
        department_id: 'dept-dso',
        created_by: 'usr-coordinator',
        title: 'Mehfil-e-Sartaaj — Dr. Satinder Sartaaj Live in Concert',
        description: 'Spectacular grand musical night by legendary poet & Sufi maestro Dr. Satinder Sartaaj at Baldev Raj Mittal Unipolis, hosting 25,000+ enthusiastic students, alumni and dignitaries.',
        banner_url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&q=80',
        venue_name: 'Baldev Raj Mittal Unipolis (Mega Open Air Amphitheatre, LPU)',
        start_date: '2026-11-28T18:00:00Z',
        end_date: '2026-11-28T23:30:00Z',
        registration_deadline: '2026-11-25T18:00:00Z',
        status: 'COMPLETED',
        risk_score: 0.10,
        attendees_count: '25,000+',
        volunteer_corps_count: 320,
        highlights: ['Grand Live Sufi Performance', '320+ Student Workforce Marshals', '100% Verified Duty Leaves Issued'],
        created_at: new Date('2026-10-01').toISOString()
      },
      {
        id: 'evt-oneindia-2026',
        department_id: 'dept-dsw',
        created_by: 'usr-coordinator',
        title: 'LPU OneIndia Annual National Youth Fest 2026',
        description: 'LPU’s flagship cultural and technological festival hosting 15,000+ delegates from across 28 states and 50+ countries.',
        banner_url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&q=80',
        venue_name: 'Shanti Devi Mittal Auditorium (Uni-Mall / Block 32)',
        start_date: '2026-11-15T09:00:00Z',
        end_date: '2026-11-15T21:00:00Z',
        registration_deadline: '2026-11-10T23:59:59Z',
        status: 'STAFFING_FINALIZED',
        risk_score: 0.15,
        attendees_count: '15,000+',
        volunteer_corps_count: 180,
        highlights: ['28 States Cultural Tableaux', 'National Folk Dance Arena', 'Inter-School Championships'],
        created_at: new Date('2026-10-01').toISOString()
      },
      {
        id: 'evt-techcon-2026',
        department_id: 'dept-coding-blocks',
        created_by: 'usr-coordinator',
        title: 'International Tech & Hackathon Conclave 2026 (Coding Blocks & SCSE)',
        description: '36-hour multi-track national hackathon, Web3 sprint, and AI symposium featuring keynote industry engineering leaders.',
        banner_url: 'https://images.unsplash.com/photo-1515187029135-18ee286d815b?w=1200&q=80',
        venue_name: 'Block 34 Mega Computer Labs & Unipolis Tech Zone',
        start_date: '2026-11-20T08:00:00Z',
        end_date: '2026-11-21T20:00:00Z',
        registration_deadline: '2026-11-18T18:00:00Z',
        status: 'RECRUITMENT_OPEN',
        risk_score: 0.35,
        attendees_count: '3,500+',
        volunteer_corps_count: 75,
        highlights: ['36-Hour Hackathon', '₹5 Lakh Prize Pool', 'Mentors from Google & Microsoft'],
        created_at: new Date('2026-10-15').toISOString()
      }
    ];

    const event_roles = [
      {
        id: 'role-reg-lead',
        event_id: 'evt-oneindia-2026',
        title: 'Registration & Delegate Helpdesk',
        description: 'Manage badge issuance, check-in kiosks, and student delegate kits.',
        capacity: 2,
        priority: 'HIGH'
      },
      {
        id: 'role-stage-tech',
        event_id: 'evt-oneindia-2026',
        title: 'Stage Production & Sound Crew',
        description: 'Manage main stage acoustics, audio consoles, projection, and microphones.',
        capacity: 1,
        priority: 'CRITICAL'
      },
      {
        id: 'role-vip-hospitality',
        event_id: 'evt-oneindia-2026',
        title: 'VIP Dignitary Hospitality',
        description: 'Escort university dignitaries, keynote speakers, and manage green room amenities.',
        capacity: 2,
        priority: 'MEDIUM'
      }
    ];

    const role_required_skills = [
      { id: 'rrs-1', event_role_id: 'role-reg-lead', skill_id: 'sk-reg', min_proficiency: 3, is_mandatory: true },
      { id: 'rrs-2', event_role_id: 'role-stage-tech', skill_id: 'sk-sound', min_proficiency: 3, is_mandatory: true },
      { id: 'rrs-3', event_role_id: 'role-vip-hospitality', skill_id: 'sk-vip', min_proficiency: 3, is_mandatory: true }
    ];

    const shifts = [
      {
        id: 'shift-reg-morning',
        event_role_id: 'role-reg-lead',
        title: 'Morning Registration Shift',
        start_time: '2026-11-15T08:30:00Z',
        end_time: '2026-11-15T13:30:00Z',
        reporting_location: 'Auditorium Gate 1 Foyer',
        capacity: 2,
        min_capacity: 1,
        status: 'SCHEDULED'
      },
      {
        id: 'shift-stage-afternoon',
        event_role_id: 'role-stage-tech',
        title: 'Inauguration & Sound Control Shift',
        start_time: '2026-11-15T13:00:00Z',
        end_time: '2026-11-15T18:00:00Z',
        reporting_location: 'Central Control Booth, Main Hall',
        capacity: 1,
        min_capacity: 1,
        status: 'SCHEDULED'
      },
      {
        id: 'shift-vip-evening',
        event_role_id: 'role-vip-hospitality',
        title: 'Evening Dignitary Reception Shift',
        start_time: '2026-11-15T16:00:00Z',
        end_time: '2026-11-15T21:00:00Z',
        reporting_location: 'Executive Lounge, Block 30',
        capacity: 2,
        min_capacity: 1,
        status: 'SCHEDULED'
      }
    ];

    const applications = [
      {
        id: 'app-1',
        event_id: 'evt-oneindia-2026',
        volunteer_profile_id: 'vp-1',
        preferred_role_id: 'role-reg-lead',
        statement: 'I managed registration at TechFest last year with zero queuing delay.',
        status: 'CONFIRMED',
        screening_notes: 'Highly capable veteran',
        ai_extracted_skills: ['Registration & Desk Coordination', 'Crowd & Queue Management'],
        ai_summary: 'Experienced organizer with proven registration flow management skills.',
        created_at: new Date('2026-10-18').toISOString()
      },
      {
        id: 'app-2',
        event_id: 'evt-oneindia-2026',
        volunteer_profile_id: 'vp-2',
        preferred_role_id: 'role-reg-lead',
        statement: 'Strong hospitality background, punctual and keen to contribute to OneIndia.',
        status: 'CONFIRMED',
        screening_notes: 'Great attitude, recommended for equity',
        ai_extracted_skills: ['VIP Guest Hospitality', 'Registration & Desk Coordination'],
        ai_summary: 'High interpersonal ratings, excellent fit for front-desk coordination.',
        created_at: new Date('2026-10-19').toISOString()
      },
      {
        id: 'app-3',
        event_id: 'evt-oneindia-2026',
        volunteer_profile_id: 'vp-3',
        preferred_role_id: 'role-stage-tech',
        statement: 'Experienced with Yamaha audio consoles and stage monitoring systems.',
        status: 'CONFIRMED',
        screening_notes: 'Strong technical fit',
        ai_extracted_skills: ['Stage Sound & Lighting Tech'],
        ai_summary: 'Ideal technical match for audio booth operations.',
        created_at: new Date('2026-10-20').toISOString()
      },
      {
        id: 'app-4',
        event_id: 'evt-oneindia-2026',
        volunteer_profile_id: 'vp-4',
        preferred_role_id: 'role-vip-hospitality',
        statement: 'President of department welfare council, certified first aider.',
        status: 'CONFIRMED',
        screening_notes: 'Reliable senior',
        ai_extracted_skills: ['First Aid & Emergency Response', 'VIP Guest Hospitality'],
        ai_summary: 'Reliable protocol lead with emergency medical cert.',
        created_at: new Date('2026-10-20').toISOString()
      }
    ];

    const assignments = [
      {
        id: 'asg-1',
        shift_id: 'shift-reg-morning',
        volunteer_profile_id: 'vp-1',
        status: 'ASSIGNED',
        score: 0.6467,
        score_breakdown: { skill_fit: 1.0, availability_fit: 1.0, experience_score: 0.8, fairness_penalty: 0.2 },
        explanation: '100% skill match and exact availability window. Fairness adjusted for 24 past hours.',
        assigned_by: 'usr-coordinator',
        created_at: new Date().toISOString()
      },
      {
        id: 'asg-2',
        shift_id: 'shift-reg-morning',
        volunteer_profile_id: 'vp-2',
        status: 'ASSIGNED',
        score: 0.6933,
        score_breakdown: { skill_fit: 1.0, availability_fit: 1.0, experience_score: 0.2, fairness_penalty: 0.03 },
        explanation: 'High fairness priority (only 4 prior duty hours) with verified registration capability.',
        assigned_by: 'usr-coordinator',
        created_at: new Date().toISOString()
      },
      {
        id: 'asg-3',
        shift_id: 'shift-stage-afternoon',
        volunteer_profile_id: 'vp-3',
        status: 'ASSIGNED',
        score: 0.6733,
        score_breakdown: { skill_fit: 1.0, availability_fit: 1.0, experience_score: 0.4, fairness_penalty: 0.1 },
        explanation: 'Level 5 sound proficiency satisfies critical technical constraint.',
        assigned_by: 'usr-coordinator',
        created_at: new Date().toISOString()
      }
    ];

    const attendance_logs = [
      {
        id: 'att-1',
        assignment_id: 'asg-1',
        check_in_time: '2026-11-15T08:25:00Z',
        check_out_time: '2026-11-15T13:30:00Z',
        checkin_method: 'COORDINATOR_TOGGLE',
        verified_by: 'usr-coordinator',
        notes: 'Punctual, excellent desk duty execution.'
      }
    ];

    const duty_records = [
      {
        id: 'duty-1',
        assignment_id: 'asg-1',
        volunteer_profile_id: 'vp-1',
        event_id: 'evt-oneindia-2026',
        verified_hours: 5.0,
        verification_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        verified_by: 'usr-coordinator',
        verified_at: new Date().toISOString()
      }
    ];

    const badges = [
      { id: 'bdg-hero', name: 'LPU Core Volunteer Hero', code: 'CORE_HERO', description: 'Completed 20+ verified duty hours', icon: 'Award', required_hours: 20.0 },
      { id: 'bdg-tech', name: 'Stage & Production Maestro', code: 'TECH_MAESTRO', description: 'Completed 2+ technical stage shifts', icon: 'Cpu', required_hours: 10.0 },
      { id: 'bdg-punctual', name: 'Zero-Delay Punctuality Star', code: 'PUNCTUAL', description: 'Zero late check-ins across all events', icon: 'Clock', required_hours: 5.0 }
    ];

    const volunteer_badges = [
      { id: 'vb-1', volunteer_profile_id: 'vp-1', badge_id: 'bdg-hero', awarded_at: new Date('2026-10-01').toISOString() },
      { id: 'vb-2', volunteer_profile_id: 'vp-1', badge_id: 'bdg-punctual', awarded_at: new Date('2026-10-01').toISOString() },
      { id: 'vb-3', volunteer_profile_id: 'vp-3', badge_id: 'bdg-tech', awarded_at: new Date('2026-10-15').toISOString() }
    ];

    const notifications = [
      {
        id: 'notif-1',
        user_id: 'usr-vol-1',
        title: 'Shift Assignment Confirmed',
        message: 'You have been assigned to "Morning Registration Shift" for OneIndia Fest 2026.',
        type: 'ASSIGNMENT',
        link: '/volunteer/schedule',
        is_read: false,
        created_at: new Date().toISOString()
      },
      {
        id: 'notif-2',
        user_id: 'usr-vol-2',
        title: 'Duty Assignment Notice',
        message: 'You have been matched to "Morning Registration Shift" at Auditorium Gate 1.',
        type: 'ASSIGNMENT',
        link: '/volunteer/schedule',
        is_read: false,
        created_at: new Date().toISOString()
      }
    ];

    const audit_logs = [
      {
        id: 'aud-1',
        user_id: 'usr-coordinator',
        action: 'OPTIMIZE_MATCHES',
        entity_type: 'events',
        entity_id: 'evt-oneindia-2026',
        old_values: {},
        new_values: { algorithm: 'OR-Tools CP-SAT', assignments_made: 3 },
        created_at: new Date().toISOString()
      }
    ];

    return {
      departments,
      users,
      volunteer_profiles,
      skills,
      volunteer_skills,
      volunteer_availability,
      events,
      event_roles,
      role_required_skills,
      shifts,
      applications,
      interviews: [],
      interview_evaluations: [],
      assignments,
      attendance_logs,
      reallocations: [],
      duty_records,
      performance_evaluations: [],
      badges,
      volunteer_badges,
      notifications,
      audit_logs
    };
  }

  // Generic Query & Mutation Helpers
  find(collectionName, predicate = () => true) {
    const coll = this.data[collectionName] || [];
    return coll.filter(predicate);
  }

  findOne(collectionName, predicate) {
    const coll = this.data[collectionName] || [];
    return coll.find(predicate) || null;
  }

  insert(collectionName, item, save = true) {
    if (!this.data[collectionName]) {
      this.data[collectionName] = [];
    }
    const record = {
      ...item,
      created_at: item.created_at || new Date().toISOString()
    };
    this.data[collectionName].push(record);
    if (save) this.saveDatabase();
    return record;
  }

  update(collectionName, predicate, updates, save = true) {
    const coll = this.data[collectionName] || [];
    const index = coll.findIndex(predicate);
    if (index === -1) return null;
    this.data[collectionName][index] = {
      ...this.data[collectionName][index],
      ...updates,
      updated_at: new Date().toISOString()
    };
    if (save) this.saveDatabase();
    return this.data[collectionName][index];
  }

  remove(collectionName, predicate, save = true) {
    const coll = this.data[collectionName] || [];
    const index = coll.findIndex(predicate);
    if (index === -1) return false;
    this.data[collectionName].splice(index, 1);
    if (save) this.saveDatabase();
    return true;
  }

  // =========================================================================
  // Dedicated User Data Storage & Fetch Methods (Dual-Mode: PG + Persistent Disk)
  // =========================================================================

  async init() {
    await postgres.init();
  }

  async getUserByEmail(email) {
    if (postgres.isConnected) {
      try {
        const res = await postgres.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
        if (res.rows.length > 0) return res.rows[0];
      } catch (e) {
        console.warn('[DB Fallback] PG getUserByEmail error, using local disk store:', e.message);
      }
    }
    return this.findOne('users', u => u.email.toLowerCase() === email.toLowerCase());
  }

  async getUserById(id) {
    if (postgres.isConnected) {
      try {
        const res = await postgres.query('SELECT * FROM users WHERE id = $1', [id]);
        if (res.rows.length > 0) return res.rows[0];
      } catch (e) {
        console.warn('[DB Fallback] PG getUserById error, using local disk store:', e.message);
      }
    }
    return this.findOne('users', u => u.id === id);
  }

  async createUser(userData) {
    // 1. Always persist to local disk database
    const localUser = this.insert('users', userData);

    // 2. Also write to PostgreSQL if connected
    if (postgres.isConnected) {
      try {
        await postgres.query(
          `INSERT INTO users (id, email, password_hash, full_name, phone, role, department_id, auth_provider)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name`,
          [
            userData.id,
            userData.email,
            userData.password_hash,
            userData.full_name,
            userData.phone || '',
            userData.role || 'VOLUNTEER',
            userData.department_id || null,
            userData.auth_provider || 'LOCAL'
          ]
        );
      } catch (e) {
        console.warn('[DB Error] Failed to write user to PG:', e.message);
      }
    }
    return localUser;
  }

  async getVolunteerProfile(userId) {
    if (postgres.isConnected) {
      try {
        const res = await postgres.query('SELECT * FROM volunteer_profiles WHERE user_id = $1', [userId]);
        if (res.rows.length > 0) return res.rows[0];
      } catch (e) {
        console.warn('[DB Fallback] PG getVolunteerProfile error:', e.message);
      }
    }
    return this.findOne('volunteer_profiles', vp => vp.user_id === userId);
  }

  async saveVolunteerProfile(profileData) {
    const existing = this.findOne('volunteer_profiles', vp => vp.id === profileData.id || vp.user_id === profileData.user_id);
    let record;
    if (existing) {
      record = this.update('volunteer_profiles', vp => vp.id === existing.id, profileData);
    } else {
      record = this.insert('volunteer_profiles', profileData);
    }

    if (postgres.isConnected) {
      try {
        await postgres.query(
          `INSERT INTO volunteer_profiles (id, user_id, reg_no, department_id, year_of_study, cgpa, bio, total_verified_hours, average_rating, total_events_completed)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
           ON CONFLICT (id) DO UPDATE SET
             total_verified_hours = EXCLUDED.total_verified_hours,
             average_rating = EXCLUDED.average_rating,
             total_events_completed = EXCLUDED.total_events_completed,
             bio = EXCLUDED.bio`,
          [
            record.id,
            record.user_id,
            record.reg_no,
            record.department_id || null,
            record.year_of_study || 2,
            record.cgpa || 8.5,
            record.bio || '',
            record.total_verified_hours || 0,
            record.average_rating || 5,
            record.total_events_completed || 0
          ]
        );
      } catch (e) {
        console.warn('[DB Error] Failed to save profile to PG:', e.message);
      }
    }
    return record;
  }

  getDatabaseStatus() {
    return {
      postgres_connected: postgres.isConnected,
      database_type: postgres.isConnected ? 'PostgreSQL (Active)' : 'Persistent Relational Store (JSON/Disk)',
      disk_file: DB_FILE,
      data_counts: {
        users: (this.data.users || []).length,
        volunteer_profiles: (this.data.volunteer_profiles || []).length,
        departments: (this.data.departments || []).length,
        events: (this.data.events || []).length,
        shifts: (this.data.shifts || []).length,
        applications: (this.data.applications || []).length,
        assignments: (this.data.assignments || []).length,
        duty_records: (this.data.duty_records || []).length
      }
    };
  }
}

export const db = new Database();
export default db;

