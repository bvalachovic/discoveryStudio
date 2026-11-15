from django.urls import path

from api.views import draft, health


urlpatterns = [
    path('api/health', health, name='health'),
    path('api/draft', draft, name='draft'),
]
