
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  Users, ArrowRight, Phone, Lock, Eye, EyeOff
} from 'lucide-react'
import { toast } from 'sonner'
import './login.css'

const schemes = [
  {
    category: 'FARMERS',
    name: 'PM-KISAN',
    description: 'Income support of ₹6,000 a year for farmer families.',
    image: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=600'
  },
  {
    category: 'HEALTH',
    name: 'Ayushman Bharat',
    description: 'Health cover of up to ₹5 lakh per family.',
    image: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=600'
  },
  {
    category: 'HOUSING',
    name: 'PM Awas Yojana',
    description: 'Financial help to build or buy a pucca house.',
    image: 'https://images.unsplash.com/photo-1518780664697-55e3ad937233?w=600'
  },
  {
    category: 'CLEAN COOKING',
    name: 'Ujjwala Yojana',
    description: 'LPG connections for women from low-income households.',
    image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=600'
  },
  {
    category: 'GIRL CHILD',
    name: 'Sukanya Samriddhi Yojana',
    description: "Savings account for a girl child's future.",
    image: 'https://images.unsplash.com/photo-1488521787991-ed7bbaae773c?w=600'
  },
  {
    category: 'SMALL BUSINESS',
    name: 'Mudra Yojana',
    description: 'Collateral-free loans for small businesses.',
    image: 'https://images.unsplash.com/photo-1454165804606-c3d57bc86b40?w=600'
  }
]

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const handleLogin = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!email || !password) {
      toast.error('Please enter your email and password.')
      return
    }

    toast.info('Demo login: Continue to create your profile.')
    navigate('/onboarding')
  }

  return (
    <main className="login-page">

      {/* HEADER */}

      <header className="login-header">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <Users size={27} />
          </span>
          <span>Namma Seva</span>
        </Link>

        <a href="#login-form" className="header-login">
          Login <ArrowRight size={18} />
        </a>
      </header>

      {/* MAIN CONTENT */}

      <div className="login-layout">

        {/* LEFT SIDE */}

        <section className="scheme-section">

          <p className="section-label">
            <span /> GOVERNMENT SCHEMES
          </p>

          <h1>
            Namma Seva
          </h1>

          <h2>Your Rights. Your Benefits.</h2>

          <p className="intro">
            Every citizen deserves access to the benefits designed for them.
            Tell us about yourself and discover government schemes that
            match your needs.
          </p>

          <div className="scheme-grid">

            {schemes.map((scheme, index) => (
              <article className="scheme-card" key={scheme.name}>

                <img
                  src={scheme.image}
                  alt={scheme.name}
                />

                <span className="scheme-category">
                  {scheme.category}
                </span>

                <span className="scheme-number">
                  0{index + 1}
                </span>

                <div className="scheme-info">
                  <h3>{scheme.name}</h3>
                  <p>{scheme.description}</p>
                </div>

              </article>
            ))}

          </div>

        </section>

        {/* RIGHT SIDE LOGIN */}

        <section className="login-panel" id="login-form">

          <p className="panel-label">
            <span /> NAMMA SEVA
          </p>

          <h2>Welcome Back</h2>

          <p className="panel-description">
            Sign in to continue to your schemes and services.
          </p>

          <form onSubmit={handleLogin}>

            <div className="form-group">
              <label htmlFor="email">Phone Number</label>

              <div className="input-wrapper">
                <Phone size={23} />

                <input
                  id="email"
                  type="tel"
                  placeholder="9876543210"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>

              <div className="input-wrapper">
                <Lock size={23} />

                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
                </button>
              </div>
            </div>

            <div className="forgot-password">
              <button
                type="button"
                onClick={() => toast.info('Password recovery is not connected yet.')}
              >
                Forgot Password?
              </button>
            </div>

            <button type="submit" className="submit-login">
              Login <ArrowRight size={20} />
            </button>

          </form>

          <div className="login-divider">
            <span />
            <Users size={19} />
            <span />
          </div>

          <p className="signup-text">
            New to Namma Seva?
            <Link to="/onboarding"> Sign Up</Link>
          </p>

        </section>

      </div>

      {/* FOOTER */}

      <footer className="login-footer">
        <span />
        ONE PLATFORM. ONE VOICE. EVERY RIGHT.
        <span />
      </footer>

    </main>
  )
}
