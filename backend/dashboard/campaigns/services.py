from django.utils import timezone
from .models import Campaign, CampaignDispatch

def resolve_audience_size(campaign):
    source, ref_id = campaign.audience_source, campaign.audience_ref_id
    try:
        if source == Campaign.AudienceSource.ALL:
            from dashboard.whatsapp.models import WhatsAppContact
            return WhatsAppContact.objects.filter(opt_in_status='SUBSCRIBED', is_blocked=False).count()
        if source == Campaign.AudienceSource.WHATSAPP_SEGMENT and ref_id:
            from dashboard.whatsapp.models import WhatsAppSegment
            obj = WhatsAppSegment.objects.filter(pk=ref_id).first()
            return (getattr(obj, 'contact_count_cached', None) or getattr(obj, 'count', None) or 0) if obj else 0
    except Exception:
        return 0
    return 0

def _dispatch_whatsapp(campaign):
    from dashboard.whatsapp.models import WhatsAppBroadcast
    c = (campaign.content or {}).get('whatsapp', {}) or {}
    return WhatsAppBroadcast.objects.create(campaign_name=campaign.name, template_id=c.get('template_id'), audience=c.get('audience', 'ALL'), segment_id=campaign.audience_ref_id or None, scheduled_at=campaign.scheduled_at)

def _dispatch_social(campaign):
    from dashboard.social.models import SocialPost
    c = (campaign.content or {}).get('social', {}) or {}
    return SocialPost.objects.create(caption=c.get('caption', ''), product_tag=c.get('product_tag', ''), scheduled_for=campaign.scheduled_at)

DISPATCHERS = {CampaignDispatch.Channel.WHATSAPP: _dispatch_whatsapp, CampaignDispatch.Channel.SOCIAL: _dispatch_social}

def dispatch_campaign(campaign):
    campaign.audience_size_cached = resolve_audience_size(campaign)
    results = []
    for channel in campaign.channels or []:
        dispatch, _ = CampaignDispatch.objects.get_or_create(campaign=campaign, channel=channel)
        try:
            fn = DISPATCHERS.get(channel)
            if fn is None:
                dispatch.status, dispatch.error = CampaignDispatch.Status.FAILED, f'Unsupported channel: {channel}'
            else:
                ext = fn(campaign)
                dispatch.external_ref_id = str(ext.pk)
                dispatch.status = CampaignDispatch.Status.SENT
                dispatch.result = {'created_id': str(ext.pk), 'channel': channel}
                dispatch.sent_at = timezone.now()
                dispatch.error = ''
            dispatch.save()
        except Exception as exc:
            dispatch.status, dispatch.error = CampaignDispatch.Status.FAILED, str(exc)
            dispatch.save()
        results.append(dispatch)
    succeeded = [d for d in results if d.status == CampaignDispatch.Status.SENT]
    if results and not succeeded: campaign.status = Campaign.Status.FAILED
    elif campaign.scheduled_at and not succeeded: campaign.status = Campaign.Status.SCHEDULED
    else: campaign.status = Campaign.Status.SENDING
    campaign.save(update_fields=['status', 'audience_size_cached', 'updated_at'])
    return results

def aggregate_analytics(campaign):
    totals = {'sent': 0, 'delivered': 0, 'opened': 0, 'clicked': 0, 'converted': 0, 'failed': 0, 'revenue': 0}
    per_channel = []
    for d in campaign.dispatches.all():
        block = {'channel': d.channel, 'status': d.status, 'external_ref_id': d.external_ref_id, **{k: 0 for k in totals}}
        if d.channel == CampaignDispatch.Channel.WHATSAPP and d.external_ref_id:
            try:
                from dashboard.whatsapp.models import WhatsAppBroadcast
                b = WhatsAppBroadcast.objects.get(pk=d.external_ref_id)
                block.update(sent=getattr(b, 'sent_count', 0) or 0, delivered=getattr(b, 'delivered_count', 0) or 0, opened=getattr(b, 'read_count', 0) or 0, clicked=getattr(b, 'replied_count', 0) or 0, failed=getattr(b, 'failed_count', 0) or 0)
            except Exception: pass
        per_channel.append(block)
        for k in totals: totals[k] += block.get(k, 0)
    return {'totals': totals, 'per_channel': per_channel}
