import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { authService } from '../services';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LogIn, Package, ArrowRight } from 'lucide-react';

export default function Login() {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authService.login(formData);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-stretch bg-black">
      {/* Left Side - Brand Section */}
      <div className="hidden lg:flex lg:w-1/2 bg-zinc-900 relative flex-col justify-center px-16">
        <div className="max-w-md mx-auto">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center">
              <Package className="h-5 w-5 text-black" />
            </div>
            <span className="text-white text-2xl font-light tracking-wide">IMS</span>
          </div>
          <h1 className="text-white text-5xl font-bold mb-4 leading-tight">
            Inventory<br />Management<br />System
          </h1>
          <p className="text-zinc-400 text-lg leading-relaxed">
            Streamline your operations with our professional inventory solution.
          </p>
          <div className="mt-12 pt-8 border-t border-zinc-800">
            <p className="text-zinc-500 text-sm">Trusted by businesses worldwide</p>
          </div>
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-md">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-semibold text-black">Welcome back</h2>
            <p className="text-zinc-500 mt-2">Sign in to your account</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-2">
                Username
              </label>
              <Input
                type="text"
                placeholder="Enter your username"
                value={formData.username}
                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                className="h-12 border-zinc-200 focus:border-black focus:ring-black"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-2">
                Password
              </label>
              <Input
                type="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="h-12 border-zinc-200 focus:border-black focus:ring-black"
                required
              />
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 text-red-600 text-sm border border-red-200">
                {error}
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-12 bg-black hover:bg-zinc-800 text-white rounded-lg"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <p className="text-center text-sm text-zinc-500 mt-8">
            Don't have an account?{' '}
            <Link to="/register" className="text-black font-medium hover:underline">
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}