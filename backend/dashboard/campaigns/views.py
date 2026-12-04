from rest_framework import generics, status
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Campaign
from .serializers import CampaignSerializer, CampaignWriteSerializer
from .services import aggregate_analytics, dispatch_campaign, resolve_audience_size

class CampaignListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsAdminUser]
    queryset = Campaign.objects.all().prefetch_related('dispatches')
    def get_serializer_class(self): return CampaignWriteSerializer if self.request.method == 'POST' else CampaignSerializer
    def create(self, request, *args, **kwargs):
        write = self.get_serializer(data=request.data); write.is_valid(raise_exception=True); data = write.validated_data
        campaign = Campaign.objects.create(
            name=data['name'], campaign_type=data['campaign_type'],
            audience_source=data.get('audience_source', Campaign.AudienceSource.ALL),
            audience_ref_id=data.get('audience_ref_id', ''), scheduled_at=data.get('scheduled_at'),
            channels=data['channels'], content=data.get('content', {}),
            created_by=request.user if request.user.is_authenticated else None,
        )
        campaign.audience_size_cached = resolve_audience_size(campaign)
        campaign.save(update_fields=['audience_size_cached'])
        return Response(CampaignSerializer(campaign).data, status=status.HTTP_201_CREATED)

class CampaignDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [IsAdminUser]
    queryset = Campaign.objects.all().prefetch_related('dispatches')
    serializer_class = CampaignSerializer

class CampaignDispatchView(APIView):
    permission_classes = [IsAdminUser]
    def post(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c: return Response({'detail': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        dispatch_campaign(c); c.refresh_from_db()
        return Response(CampaignSerializer(c).data)

class CampaignPauseView(APIView):
    permission_classes = [IsAdminUser]
    def post(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c: return Response({'detail': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        if c.status != Campaign.Status.SENDING: return Response({'detail': 'Only sending campaigns can be paused'}, status=status.HTTP_400_BAD_REQUEST)
        c.status = Campaign.Status.PAUSED; c.save(update_fields=['status', 'updated_at'])
        return Response(CampaignSerializer(c).data)

class CampaignResumeView(APIView):
    permission_classes = [IsAdminUser]
    def post(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c: return Response({'detail': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        if c.status != Campaign.Status.PAUSED: return Response({'detail': 'Only paused campaigns can be resumed'}, status=status.HTTP_400_BAD_REQUEST)
        c.status = Campaign.Status.SENDING; c.save(update_fields=['status', 'updated_at'])
        return Response(CampaignSerializer(c).data)

class CampaignAnalyticsView(APIView):
    permission_classes = [IsAdminUser]
    def get(self, request, pk):
        c = Campaign.objects.filter(pk=pk).first()
        if not c: return Response({'detail': 'Not found'}, status=status.HTTP_404_NOT_FOUND)
        return Response(aggregate_analytics(c))
