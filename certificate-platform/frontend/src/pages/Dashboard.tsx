import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { organizationService, certificateService } from '../services/api';
import { OrganizationStats, CertificateWithNFT } from '../types';
import { Award, Users, FileText, AlertCircle, CheckCircle } from 'lucide-react';
import CertificateCard from '../components/CertificateCard';
import toast from 'react-hot-toast';

const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<OrganizationStats | null>(null);
  const [recentCertificates, setRecentCertificates] = useState<CertificateWithNFT[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch stats for ADMIN/ISSUER
        if (user?.role === 'ADMIN' || user?.role === 'ISSUER') {
          const statsResponse = await organizationService.getStats();
          if (statsResponse.success && statsResponse.data) {
            setStats(statsResponse.data);
          }

          const certsResponse = await certificateService.getByIssuer();
          if (certsResponse.success && certsResponse.data) {
            console.log('Admin Dashboard - Certs from API:', certsResponse.data);
            // Convert to CertificateWithNFT format and fetch NFT data for each certificate
            const certsWithNFT: CertificateWithNFT[] = await Promise.all(
              certsResponse.data.slice(0, 6).map(async (cert: any) => {
                let nft = null;
                let imageUrl = null;
                
                try {
                  console.log('Fetching NFT for certificate:', cert.certificateId);
                  // Try to get NFT for this certificate
                  const nftResponse = await fetch(`/api/nfts/certificate/${cert.certificateId}`, {
                    headers: {
                      'Authorization': `Bearer ${localStorage.getItem('token')}`,
                    },
                  });
                  
                  if (nftResponse.ok) {
                    const nftData = await nftResponse.json();
                    console.log('NFT Response for', cert.certificateId, ':', nftData);
                    if (nftData.success && nftData.data) {
                      nft = nftData.data.nft;
                      imageUrl = nftData.data.imageUrl;
                      console.log('Set imageUrl for', cert.certificateId, ':', imageUrl);
                    }
                  }
                } catch (error) {
                  console.error('Failed to fetch NFT for', cert.certificateId, ':', error);
                }
                
                const result = {
                  certificate: cert,
                  nft,
                  imageUrl,
                };
                console.log('Final result for', cert.certificateId, ':', result);
                return result;
              })
            );
            console.log('Final certsWithNFT array:', certsWithNFT);
            setRecentCertificates(certsWithNFT);
          }
        } else {
          // Fetch my certificates for OWNER
          const certsResponse = await certificateService.getMyCertificates();
          if (certsResponse.success && certsResponse.data) {
            setRecentCertificates(certsResponse.data.slice(0, 6));
          }
        }
      } catch (error) {
        toast.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome */}
      <div className="bg-gradient-to-r from-primary-600 to-primary-800 rounded-xl p-6">
        <h2 className="text-2xl font-bold text-white mb-2">
          Welcome back, {user?.name}!
        </h2>
        <p className="text-primary-100">
          {user?.role === 'OWNER'
            ? 'View and share your blockchain-verified certificates.'
            : 'Manage certificates and users for your organization.'}
        </p>
      </div>

      {/* Stats Grid - For ADMIN/ISSUER */}
      {(user?.role === 'ADMIN' || user?.role === 'ISSUER') && stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total Certificates"
            value={stats.totalCertificates}
            icon={Award}
            color="bg-blue-500"
          />
          <StatCard
            title="Active Certificates"
            value={stats.activeCertificates}
            icon={CheckCircle}
            color="bg-green-500"
          />
          <StatCard
            title="Revoked Certificates"
            value={stats.revokedCertificates}
            icon={AlertCircle}
            color="bg-red-500"
          />
          {user?.role === 'ADMIN' && (
            <>
              <StatCard
                title="Total Users"
                value={stats.totalUsers}
                icon={Users}
                color="bg-purple-500"
              />
            </>
          )}
        </div>
      )}

      {/* Recent Certificates */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-semibold text-white">
            {user?.role === 'OWNER' ? 'My Certificates' : 'Recent Certificates'}
          </h3>
        </div>

        {recentCertificates.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {recentCertificates.map((cert) => (
              <CertificateCard
                key={cert.certificate.certificateId}
                data={cert}
                showActions={false}
              />
            ))}
          </div>
        ) : (
          <div className="bg-dark-200 rounded-xl p-8 text-center border border-gray-700">
            <Award className="w-16 h-16 mx-auto text-gray-600 mb-4" />
            <p className="text-gray-400">
              {user?.role === 'OWNER'
                ? 'You don\'t have any certificates yet.'
                : 'No certificates have been issued yet.'}
            </p>
          </div>
        )}
      </div>

      {/* Quick Actions - For ADMIN */}
      {user?.role === 'ADMIN' && (
        <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
          <h3 className="text-lg font-semibold text-white mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <QuickActionCard
              title="Issue Certificate"
              description="Create a new blockchain certificate"
              href="/certificates?action=new"
              icon={Award}
            />
            <QuickActionCard
              title="Add Template"
              description="Upload a new certificate template"
              href="/templates?action=new"
              icon={FileText}
            />
            <QuickActionCard
              title="Add User"
              description="Register a new user"
              href="/users?action=new"
              icon={Users}
            />
          </div>
        </div>
      )}
    </div>
  );
};

// Stat Card Component
interface StatCardProps {
  title: string;
  value: number;
  icon: React.FC<{ className?: string }>;
  color: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, icon: Icon, color }) => (
  <div className="bg-dark-200 rounded-xl p-6 border border-gray-700">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-gray-400 text-sm">{title}</p>
        <p className="text-3xl font-bold text-white mt-1">{value}</p>
      </div>
      <div className={`w-12 h-12 ${color} rounded-lg flex items-center justify-center`}>
        <Icon className="w-6 h-6 text-white" />
      </div>
    </div>
  </div>
);

// Quick Action Card Component
interface QuickActionCardProps {
  title: string;
  description: string;
  href: string;
  icon: React.FC<{ className?: string }>;
}

const QuickActionCard: React.FC<QuickActionCardProps> = ({ title, description, href, icon: Icon }) => (
  <a
    href={href}
    className="block p-4 bg-dark-100 rounded-lg hover:bg-dark-100/80 transition-colors group"
  >
    <div className="flex items-center space-x-3">
      <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center group-hover:bg-primary-500 transition-colors">
        <Icon className="w-5 h-5 text-white" />
      </div>
      <div>
        <p className="text-white font-medium">{title}</p>
        <p className="text-sm text-gray-400">{description}</p>
      </div>
    </div>
  </a>
);

export default Dashboard;
