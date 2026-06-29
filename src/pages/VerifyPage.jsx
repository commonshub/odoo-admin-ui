import BillQueue from '../components/BillQueue.jsx';
import BillDetail from '../components/BillDetail.jsx';

export default function VerifyPage() {
  return (
    <div className="verify-page">
      <BillQueue />
      <BillDetail />
    </div>
  );
}
